"use client";

import {
  MOODBOARD_GRID_SIZE,
  MOODBOARD_MAX_ZOOM_PERCENT,
  MOODBOARD_MIN_ZOOM_PERCENT,
  type MoodboardCardDto,
} from "@sampada/types";
import { useCallback, useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { clampZoom, snapToGrid, zoomToScale } from "./moodboard-payloads";

const CANVAS_EXTENT = 20000;

export interface CanvasCard {
  id: string;
  cardType: MoodboardCardDto["cardType"];
  positionX: number;
  positionY: number;
  width: number;
  height: number;
  zIndex: number;
  content: string | null;
  imageFilename: string | null;
  imageUrl: string | null;
  colourValue: string | null;
  version: number;
}

interface DragState {
  kind: "card";
  cardId: string;
  pointerId: number;
  grabOffsetX: number;
  grabOffsetY: number;
  originX: number;
  originY: number;
}

interface PanState {
  kind: "pan";
  pointerId: number;
  startClientX: number;
  startClientY: number;
  originPanX: number;
  originPanY: number;
}

type Interaction = DragState | PanState;

export function MoodboardCanvas({
  cards,
  zoom,
  pan,
  selectedCardId,
  canManage,
  onPanChange,
  onZoomChange,
  onSelectCard,
  onMoveCard,
  onMoveCommit,
}: {
  cards: CanvasCard[];
  zoom: number;
  pan: { x: number; y: number };
  selectedCardId: string | null;
  canManage: boolean;
  onPanChange: (pan: { x: number; y: number }) => void;
  onZoomChange: (zoom: number) => void;
  onSelectCard: (cardId: string | null) => void;
  onMoveCard: (card: CanvasCard, positionX: number, positionY: number) => void;
  onMoveCommit: () => void;
}) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const interactionRef = useRef<Interaction | null>(null);
  const [isPanning, setIsPanning] = useState(false);
  const [isDraggingCard, setIsDraggingCard] = useState(false);

  const scale = zoomToScale(zoom);

  /**
   * Converts a pointer position into canvas units. The canvas is infinite in
   * both directions, so the coordinate system is not clamped to the surface.
   */
  const toCanvasPoint = useCallback(
    (clientX: number, clientY: number) => {
      const container = containerRef.current;
      if (!container) {
        return { x: 0, y: 0 };
      }
      const rect = container.getBoundingClientRect();
      return {
        x: (clientX - rect.left - pan.x) / scale,
        y: (clientY - rect.top - pan.y) / scale,
      };
    },
    [pan.x, pan.y, scale],
  );

  const handlePointerMove = useCallback(
    (event: React.PointerEvent<HTMLDivElement>) => {
      const interaction = interactionRef.current;
      if (!interaction || interaction.pointerId !== event.pointerId) {
        return;
      }

      if (interaction.kind === "pan") {
        onPanChange({
          x:
            interaction.originPanX + (event.clientX - interaction.startClientX),
          y:
            interaction.originPanY + (event.clientY - interaction.startClientY),
        });
        return;
      }

      const point = toCanvasPoint(event.clientX, event.clientY);
      const card = cards.find((item) => item.id === interaction.cardId);
      if (!card) {
        return;
      }
      onMoveCard(
        card,
        snapToGrid(point.x - interaction.grabOffsetX),
        snapToGrid(point.y - interaction.grabOffsetY),
      );
    },
    [cards, onMoveCard, onPanChange, toCanvasPoint],
  );

  const endInteraction = useCallback(
    (event: React.PointerEvent<HTMLDivElement>) => {
      const interaction = interactionRef.current;
      if (!interaction || interaction.pointerId !== event.pointerId) {
        return;
      }
      interactionRef.current = null;
      setIsPanning(false);
      setIsDraggingCard(false);
      containerRef.current?.releasePointerCapture?.(event.pointerId);
      if (interaction.kind === "card") {
        // The drag is committed once, when the pointer is released, so a drag
        // does not flood the API with requests.
        onMoveCommit();
      }
    },
    [onMoveCommit],
  );

  const handleCanvasPointerDown = (
    event: React.PointerEvent<HTMLDivElement>,
  ) => {
    if (event.button !== 0) {
      return;
    }
    onSelectCard(null);
    interactionRef.current = {
      kind: "pan",
      pointerId: event.pointerId,
      startClientX: event.clientX,
      startClientY: event.clientY,
      originPanX: pan.x,
      originPanY: pan.y,
    };
    setIsPanning(true);
    containerRef.current?.focus({ preventScroll: true });
    containerRef.current?.setPointerCapture?.(event.pointerId);
  };

  const handleCardPointerDown = (
    event: React.PointerEvent<HTMLDivElement>,
    card: CanvasCard,
  ) => {
    if (!canManage || event.button !== 0) {
      onSelectCard(card.id);
      return;
    }
    event.stopPropagation();
    onSelectCard(card.id);

    const point = toCanvasPoint(event.clientX, event.clientY);
    interactionRef.current = {
      kind: "card",
      cardId: card.id,
      pointerId: event.pointerId,
      grabOffsetX: point.x - card.positionX,
      grabOffsetY: point.y - card.positionY,
      originX: card.positionX,
      originY: card.positionY,
    };
    setIsDraggingCard(true);
    containerRef.current?.focus({ preventScroll: true });
    containerRef.current?.setPointerCapture?.(event.pointerId);
  };

  const handleWheel = useCallback(
    (event: React.WheelEvent<HTMLDivElement>) => {
      const container = containerRef.current;
      if (!container) {
        return;
      }
      const rect = container.getBoundingClientRect();
      const pointerX = event.clientX - rect.left;
      const pointerY = event.clientY - rect.top;

      // The zoom is anchored on the pointer, so the point under the cursor
      // stays under the cursor while the board zooms.
      const nextZoom = clampZoom(zoom + (event.deltaY < 0 ? 10 : -10));
      if (nextZoom === zoom) {
        return;
      }
      const nextScale = zoomToScale(nextZoom);
      const canvasX = (pointerX - pan.x) / scale;
      const canvasY = (pointerY - pan.y) / scale;

      onZoomChange(nextZoom);
      onPanChange({
        x: pointerX - canvasX * nextScale,
        y: pointerY - canvasY * nextScale,
      });
    },
    [onPanChange, onZoomChange, pan.x, pan.y, scale, zoom],
  );

  useEffect(() => {
    const container = containerRef.current;
    if (!container) {
      return;
    }
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        onSelectCard(null);
        return;
      }
      if (!selectedCardId || !canManage) {
        return;
      }
      const card = cards.find((item) => item.id === selectedCardId);
      if (!card) {
        return;
      }
      const step = event.shiftKey
        ? MOODBOARD_GRID_SIZE * 4
        : MOODBOARD_GRID_SIZE;
      const offsets: Record<string, [number, number]> = {
        ArrowUp: [0, -step],
        ArrowDown: [0, step],
        ArrowLeft: [-step, 0],
        ArrowRight: [step, 0],
      };
      const offset = offsets[event.key];
      if (!offset) {
        return;
      }
      event.preventDefault();
      onMoveCard(
        card,
        snapToGrid(card.positionX + offset[0]),
        snapToGrid(card.positionY + offset[1]),
      );
      // A keyboard nudge is a single move, so it is committed straight away.
      onMoveCommit();
    };
    container.addEventListener("keydown", handleKeyDown);
    return () => container.removeEventListener("keydown", handleKeyDown);
  }, [
    canManage,
    cards,
    onMoveCard,
    onMoveCommit,
    onSelectCard,
    selectedCardId,
  ]);

  const cursorClass = isDraggingCard
    ? "cursor-grabbing"
    : isPanning
      ? "cursor-grabbing"
      : canManage
        ? "cursor-grab"
        : "cursor-default";

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <Button
            className="w-11 px-0"
            variant="secondary"
            aria-label="Zoom out"
            onClick={() => onZoomChange(clampZoom(zoom - 10))}
            disabled={zoom <= MOODBOARD_MIN_ZOOM_PERCENT}
          >
            −
          </Button>
          <span className="min-w-16 text-center text-sm font-semibold tabular-nums">
            {zoom}%
          </span>
          <Button
            className="w-11 px-0"
            variant="secondary"
            aria-label="Zoom in"
            onClick={() => onZoomChange(clampZoom(zoom + 10))}
            disabled={zoom >= MOODBOARD_MAX_ZOOM_PERCENT}
          >
            +
          </Button>
        </div>
        <p className="text-xs text-white/45">
          Scroll to zoom. Drag the canvas to pan. Drag a card to move it.
        </p>
      </div>

      <div
        ref={containerRef}
        role="application"
        aria-label="Moodboard canvas"
        tabIndex={0}
        className={`relative h-[28rem] w-full overflow-hidden border border-white/15 bg-black outline-none focus-visible:border-white/40 ${cursorClass}`}
        onPointerDown={handleCanvasPointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={endInteraction}
        onPointerCancel={endInteraction}
        onWheel={handleWheel}
      >
        <div
          className="absolute left-0 top-0 origin-top-left"
          style={{
            width: CANVAS_EXTENT,
            height: CANVAS_EXTENT,
            transform: `translate(${pan.x}px, ${pan.y}px) scale(${scale})`,
            backgroundImage:
              "linear-gradient(to right, rgba(255,255,255,0.06) 1px, transparent 1px), linear-gradient(to bottom, rgba(255,255,255,0.06) 1px, transparent 1px)",
            backgroundSize: `${MOODBOARD_GRID_SIZE}px ${MOODBOARD_GRID_SIZE}px`,
          }}
        >
          {cards.map((card) => (
            <CanvasCardView
              key={card.id}
              card={card}
              isSelected={card.id === selectedCardId}
              canManage={canManage}
              onPointerDown={(event) => handleCardPointerDown(event, card)}
            />
          ))}
        </div>
      </div>
    </div>
  );
}

function CanvasCardView({
  card,
  isSelected,
  canManage,
  onPointerDown,
}: {
  card: CanvasCard;
  isSelected: boolean;
  canManage: boolean;
  onPointerDown: (event: React.PointerEvent<HTMLDivElement>) => void;
}) {
  return (
    <div
      role="button"
      tabIndex={-1}
      aria-label={`${card.cardType.toLowerCase().replace("_", " ")} card`}
      aria-pressed={isSelected}
      onPointerDown={onPointerDown}
      className={`absolute select-none border bg-panel p-3 text-left transition-[border-color,box-shadow] duration-150 ${
        isSelected
          ? "border-white shadow-[0_0_0_1px_rgba(255,255,255,0.35)]"
          : "border-white/25"
      } ${canManage ? "cursor-grab active:cursor-grabbing" : "cursor-default"}`}
      style={{
        left: card.positionX,
        top: card.positionY,
        width: card.width,
        height: card.height,
        zIndex: card.zIndex,
      }}
    >
      {card.cardType === "IMAGE" ? (
        card.imageUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={card.imageUrl}
            alt={card.imageFilename ?? "Moodboard reference"}
            className="h-full w-full object-cover outline outline-1 outline-white/10"
          />
        ) : (
          <div className="flex h-full w-full items-center justify-center border border-dashed border-white/20 text-xs uppercase tracking-[0.14em] text-white/40">
            No image
          </div>
        )
      ) : null}

      {card.cardType === "TEXT" ? (
        <p className="h-full w-full overflow-hidden whitespace-pre-wrap text-sm leading-6 text-white/85">
          {card.content}
        </p>
      ) : null}

      {card.cardType === "COLOUR_SWATCH" ? (
        <div
          className="h-full w-full border border-white/25"
          style={{ backgroundColor: card.colourValue ?? "#191919" }}
        />
      ) : null}
    </div>
  );
}
