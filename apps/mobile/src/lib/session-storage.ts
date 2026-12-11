import * as SecureStore from "expo-secure-store";
import { Platform } from "react-native";

const MAX_CHUNK_BYTES = 1_800;
const MANIFEST_SUFFIX = ".manifest";
const PART_SUFFIX = ".part";

interface StorageBackend {
  getItem(key: string): Promise<string | null>;
  setItem(key: string, value: string): Promise<void>;
  removeItem(key: string): Promise<void>;
}

const memoryStorage = new Map<string, string>();

const webBackend: StorageBackend = {
  async getItem(key) {
    if (typeof globalThis.localStorage === "undefined") {
      return memoryStorage.get(key) ?? null;
    }

    return globalThis.localStorage.getItem(key);
  },
  async setItem(key, value) {
    if (typeof globalThis.localStorage === "undefined") {
      memoryStorage.set(key, value);
      return;
    }

    globalThis.localStorage.setItem(key, value);
  },
  async removeItem(key) {
    if (typeof globalThis.localStorage === "undefined") {
      memoryStorage.delete(key);
      return;
    }

    globalThis.localStorage.removeItem(key);
  },
};

const nativeBackend: StorageBackend = {
  getItem(key) {
    return SecureStore.getItemAsync(key);
  },
  async setItem(key, value) {
    await SecureStore.setItemAsync(key, value);
  },
  async removeItem(key) {
    await SecureStore.deleteItemAsync(key);
  },
};

const backend: StorageBackend =
  Platform.OS === "web" ? webBackend : nativeBackend;

function utf8ByteLength(character: string): number {
  const codePoint = character.codePointAt(0) ?? 0;

  if (codePoint <= 0x7f) {
    return 1;
  }

  if (codePoint <= 0x7ff) {
    return 2;
  }

  if (codePoint <= 0xffff) {
    return 3;
  }

  return 4;
}

function splitIntoChunks(value: string): string[] {
  if (value.length === 0) {
    return [""];
  }

  const chunks: string[] = [];
  let currentChunk = "";
  let currentBytes = 0;

  for (const character of value) {
    const characterBytes = utf8ByteLength(character);

    if (currentChunk && currentBytes + characterBytes > MAX_CHUNK_BYTES) {
      chunks.push(currentChunk);
      currentChunk = "";
      currentBytes = 0;
    }

    currentChunk += character;
    currentBytes += characterBytes;
  }

  chunks.push(currentChunk);
  return chunks;
}

function manifestKey(key: string): string {
  return `${key}${MANIFEST_SUFFIX}`;
}

function partKey(key: string, index: number): string {
  return `${key}${PART_SUFFIX}.${index}`;
}

async function getItem(key: string): Promise<string | null> {
  const manifest = await backend.getItem(manifestKey(key));

  if (manifest === null) {
    return null;
  }

  const count = Number.parseInt(manifest, 10);

  if (!Number.isInteger(count) || count < 1 || count > 100) {
    throw new Error("The stored authentication session is invalid.");
  }

  const chunks = await Promise.all(
    Array.from({ length: count }, (_, index) =>
      backend.getItem(partKey(key, index)),
    ),
  );

  if (chunks.some((chunk) => chunk === null)) {
    throw new Error("The stored authentication session is incomplete.");
  }

  return chunks.join("");
}

async function setItem(key: string, value: string): Promise<void> {
  const chunks = splitIntoChunks(value);
  const previousManifest = await backend.getItem(manifestKey(key));
  const previousCount = previousManifest
    ? Number.parseInt(previousManifest, 10)
    : 0;

  await backend.removeItem(manifestKey(key));

  await Promise.all(
    chunks.map((chunk, index) => backend.setItem(partKey(key, index), chunk)),
  );

  await backend.setItem(manifestKey(key), String(chunks.length));

  if (Number.isInteger(previousCount) && previousCount > chunks.length) {
    await Promise.all(
      Array.from({ length: previousCount - chunks.length }, (_, index) =>
        backend.removeItem(partKey(key, chunks.length + index)),
      ),
    );
  }
}

async function removeItem(key: string): Promise<void> {
  const manifest = await backend.getItem(manifestKey(key));
  const count = manifest ? Number.parseInt(manifest, 10) : 0;

  await backend.removeItem(manifestKey(key));

  if (Number.isInteger(count) && count > 0) {
    await Promise.all(
      Array.from({ length: count }, (_, index) =>
        backend.removeItem(partKey(key, index)),
      ),
    );
  }
}

export const sessionStorage = {
  getItem,
  setItem,
  removeItem,
};
