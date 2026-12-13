"use client";

import {
  MOODBOARD_DEFAULT_ZOOM_PERCENT,
  type MoodboardCardDto,
  type MoodboardCardType,
  type MoodboardDto,
} from "@sampada/types";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useMemo, useRef, useState } from "react";
import { getWebApiClient } from "@/lib/api-client";
import { getApiErrorMessage } from "@/lib/api-errors";
import { Button } from "@/components/ui/button";
import { FieldError } from "@/components/ui/field-error";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Panel } from "@/components/ui/panel";
import { Select } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import {
  EmptyState,
  LoadingRows,
  ManagementHeading,
  ResourceError,
} from "@/components/production-management/shared";
import {
  MoodboardCanvas,
  type CanvasCard,
} from "@/components/production-management/moodboard-canvas";
import {
  toMoodboardCardPayload,
  toMoodboardCardUpdatePayload,
  toMoodboardPayload,
  type MoodboardCardFormValues,
  type MoodboardFormValues,
} from "@/components/production-management/moodboard-payloads";

const emptyBoardValues: MoodboardFormValues = {
  title: "",
  description: "",
};

const emptyCardValues: MoodboardCardFormValues = {
  cardType: "TEXT",
  content: "",
  colourValue: "#191919",
};

const cardTypeLabels: Record<MoodboardCardType, string> = {
  IMAGE: "Image",
  TEXT: "Text",
  COLOUR_SWATCH: "Colour swatch",
};

export function MoodboardManagement({
  productionId,
  canManage,
}: {
  productionId: string;
  canManage: boolean;
}) {
  const api = getWebApiClient();
  const queryClient = useQueryClient();
  const [selectedBoardId, setSelectedBoardId] = useState<string | null>(null);
  const [isBoardFormOpen, setIsBoardFormOpen] = useState(false);
  const [boardValues, setBoardValues] =
    useState<MoodboardFormValues>(emptyBoardValues);
  const [error, setError] = useState<string | undefined>(undefined);

  const boardsQuery = useQuery({
    queryKey: ["production-moodboards", productionId],
    queryFn: () => api.moodboards.list(productionId, { pageSize: 100 }),
  });

  const boards = boardsQuery.data?.items ?? [];
  const activeBoardId = selectedBoardId ?? boards[0]?.id ?? null;

  const boardQuery = useQuery({
    queryKey: ["production-moodboard", productionId, activeBoardId],
    queryFn: () => api.moodboards.get(productionId, activeBoardId as string),
    enabled: activeBoardId !== null,
  });

  const invalidate = async () => {
    await queryClient.invalidateQueries({
      queryKey: ["production-moodboards", productionId],
    });
    await queryClient.invalidateQueries({
      queryKey: ["production-moodboard", productionId, activeBoardId],
    });
  };

  const boardMutation = useMutation({
    mutationFn: (payload: ReturnType<typeof toMoodboardPayload>) =>
      api.moodboards.create(productionId, payload),
    onSuccess: async (board) => {
      setIsBoardFormOpen(false);
      setBoardValues(emptyBoardValues);
      setSelectedBoardId(board.id);
      setError(undefined);
      await invalidate();
    },
  });

  const deleteBoardMutation = useMutation({
    mutationFn: (id: string) => api.moodboards.remove(productionId, id),
    onSuccess: async () => {
      setSelectedBoardId(null);
      setError(undefined);
      await invalidate();
    },
  });

  if (boardsQuery.isPending) {
    return <LoadingRows count={4} />;
  }
  if (boardsQuery.isError) {
    return (
      <ResourceError
        error={boardsQuery.error}
        onRetry={() => void boardsQuery.refetch()}
      />
    );
  }

  return (
    <div className="space-y-8">
      <ManagementHeading
        eyebrow="Creative"
        title="Moodboards"
        description="Collect references, notes, and colours on an infinite canvas. The layout is saved with the production, so everyone sees the same board."
      />

      <div className="grid gap-8 lg:grid-cols-[18rem_1fr]">
        <Panel className="h-fit">
          <div className="flex items-center justify-between gap-3">
            <h2 className="text-lg font-semibold tracking-[-0.02em]">Boards</h2>
            {canManage ? (
              <Button
                variant="secondary"
                onClick={() => {
                  setIsBoardFormOpen((open) => !open);
                  setError(undefined);
                }}
              >
                {isBoardFormOpen ? "Close" : "Add"}
              </Button>
            ) : null}
          </div>

          {isBoardFormOpen ? (
            <form
              className="mt-5 space-y-4"
              noValidate
              onSubmit={(event) => {
                event.preventDefault();
                try {
                  const payload = toMoodboardPayload(boardValues);
                  setError(undefined);
                  boardMutation.mutate(payload, {
                    onError: (mutationError) =>
                      setError(getApiErrorMessage(mutationError)),
                  });
                } catch (submissionError) {
                  setError(
                    submissionError instanceof Error
                      ? submissionError.message
                      : "The moodboard could not be prepared.",
                  );
                }
              }}
            >
              <div className="space-y-2">
                <Label htmlFor="moodboard-title">Title</Label>
                <Input
                  id="moodboard-title"
                  value={boardValues.title}
                  onChange={(event) =>
                    setBoardValues({
                      ...boardValues,
                      title: event.target.value,
                    })
                  }
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="moodboard-description">Description</Label>
                <Textarea
                  id="moodboard-description"
                  value={boardValues.description}
                  onChange={(event) =>
                    setBoardValues({
                      ...boardValues,
                      description: event.target.value,
                    })
                  }
                />
              </div>
              <Button type="submit" disabled={boardMutation.isPending}>
                Create board
              </Button>
            </form>
          ) : null}

          {boards.length === 0 ? (
            <div className="mt-5">
              <EmptyState
                title="No moodboards"
                description="Create a board to start collecting references."
              />
            </div>
          ) : (
            <ul className="mt-5 divide-y divide-white/10 border-y border-white/15">
              {boards.map((board) => (
                <li key={board.id}>
                  <button
                    type="button"
                    onClick={() => setSelectedBoardId(board.id)}
                    aria-current={
                      board.id === activeBoardId ? "true" : undefined
                    }
                    className={`flex w-full items-center justify-between gap-3 py-3 text-left transition-colors duration-150 ${
                      board.id === activeBoardId
                        ? "text-white"
                        : "text-white/60 hover:text-white"
                    }`}
                  >
                    <span className="min-w-0">
                      <span className="block truncate text-sm font-semibold">
                        {board.title}
                      </span>
                      <span className="mt-1 block text-xs uppercase tracking-[0.14em] text-white/40">
                        {board.cardCount} cards
                      </span>
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}

          {activeBoardId && canManage ? (
            <Button
              className="mt-5"
              variant="quiet"
              onClick={() =>
                deleteBoardMutation.mutate(activeBoardId, {
                  onError: (mutationError) =>
                    setError(getApiErrorMessage(mutationError)),
                })
              }
              disabled={deleteBoardMutation.isPending}
            >
              Delete board
            </Button>
          ) : null}
        </Panel>

        <div className="min-w-0">
          {activeBoardId === null ? (
            <Panel>
              <EmptyState
                title="No board selected"
                description="Create a moodboard to open the canvas."
              />
            </Panel>
          ) : boardQuery.isPending ? (
            <Panel>
              <LoadingRows count={3} />
            </Panel>
          ) : boardQuery.isError ? (
            <Panel>
              <ResourceError
                error={boardQuery.error}
                onRetry={() => void boardQuery.refetch()}
              />
            </Panel>
          ) : (
            <MoodboardBoard
              key={activeBoardId}
              productionId={productionId}
              board={boardQuery.data}
              canManage={canManage}
              onError={setError}
              onChanged={invalidate}
            />
          )}
        </div>
      </div>

      {error ? <FieldError message={error} /> : null}
    </div>
  );
}

function MoodboardBoard({
  productionId,
  board,
  canManage,
  onError,
  onChanged,
}: {
  productionId: string;
  board: MoodboardDto & { cards: MoodboardCardDto[] };
  canManage: boolean;
  onError: (message: string | undefined) => void;
  onChanged: () => Promise<void>;
}) {
  const api = getWebApiClient();
  const [cards, setCards] = useState<MoodboardCardDto[]>(board.cards);
  const [syncedCardIds, setSyncedCardIds] = useState(() =>
    board.cards.map((card) => card.id).join(","),
  );
  const [selectedCardId, setSelectedCardId] = useState<string | null>(null);
  const [zoom, setZoom] = useState(MOODBOARD_DEFAULT_ZOOM_PERCENT);
  const [pan, setPan] = useState({ x: 48, y: 48 });
  const [isCardFormOpen, setIsCardFormOpen] = useState(false);
  const [cardValues, setCardValues] =
    useState<MoodboardCardFormValues>(emptyCardValues);
  const pendingMoveRef = useRef<{
    cardId: string;
    positionX: number;
    positionY: number;
  } | null>(null);
  const [draftPositions, setDraftPositions] = useState<
    Record<string, { x: number; y: number }>
  >({});

  // The local card list carries the signed image URLs. It is resynchronised
  // with the server when a card is added or removed, so a refetch does not
  // swap the signed URLs under the images. The dragged position lives in a
  // separate draft map until the server confirms the move.
  const serverCardIds = board.cards.map((card) => card.id).join(",");
  if (serverCardIds !== syncedCardIds) {
    setSyncedCardIds(serverCardIds);
    setCards(board.cards);
    setDraftPositions({});
  }

  const canvasCards = useMemo<CanvasCard[]>(
    () =>
      cards.map((card) => {
        const draft = draftPositions[card.id];
        return {
          id: card.id,
          cardType: card.cardType,
          positionX: draft?.x ?? card.positionX,
          positionY: draft?.y ?? card.positionY,
          width: card.width,
          height: card.height,
          zIndex: card.zIndex,
          content: card.content,
          imageFilename: card.imageFilename,
          imageUrl: card.imageUrl,
          colourValue: card.colourValue,
          version: card.version,
        };
      }),
    [cards, draftPositions],
  );

  const selectedCard = cards.find((card) => card.id === selectedCardId) ?? null;

  /**
   * Moves the card locally while the pointer is down, and records where it
   * landed. The move is committed once, when the pointer is released, so a
   * drag does not flood the API with requests.
   */
  const handleMoveCard = (
    card: CanvasCard,
    positionX: number,
    positionY: number,
  ) => {
    pendingMoveRef.current = { cardId: card.id, positionX, positionY };
    setDraftPositions((current) => ({
      ...current,
      [card.id]: { x: positionX, y: positionY },
    }));
  };

  const commitMove = async () => {
    const pending = pendingMoveRef.current;
    pendingMoveRef.current = null;
    if (!pending) {
      return;
    }
    const card = cards.find((item) => item.id === pending.cardId);
    if (!card) {
      return;
    }
    // A drag that lands where the card already sits does not need a write.
    if (
      card.positionX === pending.positionX &&
      card.positionY === pending.positionY
    ) {
      setDraftPositions((current) => {
        const next = { ...current };
        delete next[pending.cardId];
        return next;
      });
      return;
    }
    try {
      const moved = await api.moodboards.moveCard(
        productionId,
        board.id,
        pending.cardId,
        {
          positionX: pending.positionX,
          positionY: pending.positionY,
          expectedVersion: card.version,
        },
      );
      setDraftPositions((current) => {
        const next = { ...current };
        delete next[pending.cardId];
        return next;
      });
      setCards((current) =>
        current.map((item) => (item.id === moved.id ? moved : item)),
      );
      onError(undefined);
    } catch (moveError) {
      setDraftPositions((current) => {
        const next = { ...current };
        delete next[pending.cardId];
        return next;
      });
      onError(getApiErrorMessage(moveError));
      await onChanged();
    }
  };

  const createCardMutation = useMutation({
    mutationFn: (payload: ReturnType<typeof toMoodboardCardPayload>) =>
      api.moodboards.createCard(productionId, board.id, payload),
    onSuccess: async (card) => {
      setCards((current) => [...current, card]);
      setIsCardFormOpen(false);
      setCardValues(emptyCardValues);
      onError(undefined);
      await onChanged();
    },
  });

  const deleteCardMutation = useMutation({
    mutationFn: (cardId: string) =>
      api.moodboards.removeCard(productionId, board.id, cardId),
    onSuccess: async (_result, cardId) => {
      setCards((current) => current.filter((card) => card.id !== cardId));
      setSelectedCardId(null);
      onError(undefined);
      await onChanged();
    },
  });

  const uploadImageMutation = useMutation({
    mutationFn: (file: File) =>
      api.moodboards.uploadCardImage(
        productionId,
        board.id,
        selectedCardId as string,
        file,
      ),
    onSuccess: async (card) => {
      setCards((current) =>
        current.map((item) => (item.id === card.id ? card : item)),
      );
      onError(undefined);
      await onChanged();
    },
  });

  return (
    <Panel>
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0">
          <h2 className="truncate text-xl font-semibold tracking-[-0.02em]">
            {board.title}
          </h2>
          {board.description ? (
            <p className="mt-2 max-w-2xl text-sm leading-6 text-white/55">
              {board.description}
            </p>
          ) : null}
        </div>
        {canManage ? (
          <Button
            variant="secondary"
            onClick={() => {
              setIsCardFormOpen((open) => !open);
              setCardValues(emptyCardValues);
              onError(undefined);
            }}
          >
            {isCardFormOpen ? "Close" : "Add card"}
          </Button>
        ) : null}
      </div>

      {isCardFormOpen ? (
        <form
          className="mt-6 grid gap-5 md:grid-cols-3"
          noValidate
          onSubmit={(event) => {
            event.preventDefault();
            try {
              const payload = toMoodboardCardPayload(cardValues);
              onError(undefined);
              createCardMutation.mutate(payload, {
                onError: (mutationError) =>
                  onError(getApiErrorMessage(mutationError)),
              });
            } catch (submissionError) {
              onError(
                submissionError instanceof Error
                  ? submissionError.message
                  : "The card could not be prepared.",
              );
            }
          }}
        >
          <div className="space-y-2">
            <Label htmlFor="card-type">Card type</Label>
            <Select
              id="card-type"
              value={cardValues.cardType}
              onChange={(event) =>
                setCardValues({
                  ...cardValues,
                  cardType: event.target.value as MoodboardCardType,
                })
              }
            >
              {(Object.keys(cardTypeLabels) as MoodboardCardType[]).map(
                (type) => (
                  <option key={type} value={type}>
                    {cardTypeLabels[type]}
                  </option>
                ),
              )}
            </Select>
          </div>

          {cardValues.cardType === "TEXT" ? (
            <div className="space-y-2 md:col-span-2">
              <Label htmlFor="card-content">Text</Label>
              <Textarea
                id="card-content"
                value={cardValues.content}
                onChange={(event) =>
                  setCardValues({ ...cardValues, content: event.target.value })
                }
              />
            </div>
          ) : null}

          {cardValues.cardType === "COLOUR_SWATCH" ? (
            <div className="space-y-2">
              <Label htmlFor="card-colour">Colour</Label>
              <Input
                id="card-colour"
                value={cardValues.colourValue}
                onChange={(event) =>
                  setCardValues({
                    ...cardValues,
                    colourValue: event.target.value,
                  })
                }
              />
            </div>
          ) : null}

          {cardValues.cardType === "IMAGE" ? (
            <p className="text-sm text-white/55 md:col-span-2">
              The card is created empty. Attach an image from the card inspector
              once it is on the board.
            </p>
          ) : null}

          <div className="md:col-span-3">
            <Button type="submit" disabled={createCardMutation.isPending}>
              Create card
            </Button>
          </div>
        </form>
      ) : null}

      <div className="mt-6">
        <MoodboardCanvas
          cards={canvasCards}
          zoom={zoom}
          pan={pan}
          selectedCardId={selectedCardId}
          canManage={canManage}
          onPanChange={setPan}
          onZoomChange={setZoom}
          onSelectCard={setSelectedCardId}
          onMoveCard={handleMoveCard}
          onMoveCommit={() => void commitMove()}
        />
      </div>

      <div className="mt-4 flex justify-end">
        <p className="text-xs text-white/40">
          The layout is saved when a card is dropped.
        </p>
      </div>

      {selectedCard ? (
        <CardInspector
          key={`${selectedCard.id}:${selectedCard.version}`}
          productionId={productionId}
          boardId={board.id}
          card={selectedCard}
          canManage={canManage}
          onClose={() => setSelectedCardId(null)}
          onUpdated={(updated) => {
            setCards((current) =>
              current.map((item) => (item.id === updated.id ? updated : item)),
            );
            onError(undefined);
            void onChanged();
          }}
          onError={onError}
          isUploading={uploadImageMutation.isPending}
          onUploadImage={(file) =>
            uploadImageMutation.mutate(file, {
              onError: (mutationError) =>
                onError(getApiErrorMessage(mutationError)),
            })
          }
          onDelete={() =>
            deleteCardMutation.mutate(selectedCard.id, {
              onError: (mutationError) =>
                onError(getApiErrorMessage(mutationError)),
            })
          }
          isDeleting={deleteCardMutation.isPending}
        />
      ) : null}
    </Panel>
  );
}

function CardInspector({
  productionId,
  boardId,
  card,
  canManage,
  onClose,
  onUpdated,
  onError,
  isUploading,
  onUploadImage,
  onDelete,
  isDeleting,
}: {
  productionId: string;
  boardId: string;
  card: MoodboardCardDto;
  canManage: boolean;
  onClose: () => void;
  onUpdated: (card: MoodboardCardDto) => void;
  onError: (message: string | undefined) => void;
  isUploading: boolean;
  onUploadImage: (file: File) => void;
  onDelete: () => void;
  isDeleting: boolean;
}) {
  const api = getWebApiClient();
  const [content, setContent] = useState(card.content ?? "");
  const [colourValue, setColourValue] = useState(card.colourValue ?? "");
  const [isDirty, setIsDirty] = useState(false);

  const save = async () => {
    try {
      const payload = toMoodboardCardUpdatePayload({ content, colourValue });
      const updated = await api.moodboards.updateCard(
        productionId,
        boardId,
        card.id,
        { ...payload, expectedVersion: card.version },
      );
      onUpdated(updated);
    } catch (saveError) {
      onError(getApiErrorMessage(saveError));
    }
  };

  return (
    <section className="mt-6 border-t border-white/15 pt-6">
      <div className="flex items-center justify-between gap-3">
        <h3 className="text-sm font-semibold uppercase tracking-[0.18em] text-white/45">
          {cardTypeLabels[card.cardType]} card
        </h3>
        <Button variant="quiet" onClick={onClose}>
          Close
        </Button>
      </div>

      {canManage && card.cardType === "TEXT" ? (
        <div className="mt-4 space-y-2">
          <Label htmlFor="inspector-content">Text</Label>
          <Textarea
            id="inspector-content"
            value={content}
            onChange={(event) => {
              setContent(event.target.value);
              setIsDirty(true);
            }}
          />
        </div>
      ) : null}

      {canManage && card.cardType === "COLOUR_SWATCH" ? (
        <div className="mt-4 space-y-2">
          <Label htmlFor="inspector-colour">Colour</Label>
          <Input
            id="inspector-colour"
            value={colourValue}
            onChange={(event) => {
              setColourValue(event.target.value);
              setIsDirty(true);
            }}
          />
        </div>
      ) : null}

      {card.cardType === "TEXT" && !canManage ? (
        <p className="mt-4 whitespace-pre-wrap text-sm leading-6 text-white/70">
          {card.content}
        </p>
      ) : null}

      {card.cardType === "IMAGE" ? (
        <div className="mt-4 space-y-3">
          {card.imageUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={card.imageUrl}
              alt={card.imageFilename ?? "Moodboard reference"}
              className="max-h-64 w-full object-cover outline outline-1 outline-white/10"
            />
          ) : (
            <p className="text-sm text-white/55">No image attached yet.</p>
          )}
          {canManage ? (
            <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
              <label className="inline-flex min-h-11 cursor-pointer items-center justify-center border border-white/30 bg-panel px-4 py-2 text-sm font-semibold text-white transition-[background-color,border-color] duration-150 hover:border-white hover:bg-black">
                {isUploading ? "Uploading…" : "Attach image"}
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  className="sr-only"
                  disabled={isUploading}
                  onChange={(event) => {
                    const file = event.target.files?.[0];
                    if (file) {
                      onUploadImage(file);
                    }
                    event.target.value = "";
                  }}
                />
              </label>
              <p className="text-xs text-white/45">
                JPEG, PNG, or WebP, up to 5 MB.
              </p>
            </div>
          ) : null}
        </div>
      ) : null}

      <dl className="mt-5 flex flex-wrap gap-6 text-sm">
        <div>
          <dt className="text-white/45">Position</dt>
          <dd className="mt-1 font-semibold tabular-nums">
            {card.positionX}, {card.positionY}
          </dd>
        </div>
        <div>
          <dt className="text-white/45">Layer</dt>
          <dd className="mt-1 font-semibold tabular-nums">{card.zIndex}</dd>
        </div>
        <div>
          <dt className="text-white/45">Version</dt>
          <dd className="mt-1 font-semibold tabular-nums">{card.version}</dd>
        </div>
      </dl>

      {canManage ? (
        <div className="mt-5 flex flex-wrap gap-2">
          {card.cardType !== "IMAGE" ? (
            <Button onClick={() => void save()} disabled={!isDirty}>
              Save card
            </Button>
          ) : null}
          <Button variant="quiet" onClick={onDelete} disabled={isDeleting}>
            Delete card
          </Button>
        </div>
      ) : null}
    </section>
  );
}
