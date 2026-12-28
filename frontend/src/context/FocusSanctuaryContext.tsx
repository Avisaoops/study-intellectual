"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  BUILT_IN_GALLERY,
  MotivationCategory,
  MotivationItem,
  STUDY_QUOTES,
} from "@/data/motivationGallery";

export type SanctuaryTheme = "light" | "dark";
export type ImageDisplayMode = "card" | "backdrop";
export type AmbientSoundType = "off" | "gentle_rain" | "warm_drone";

export interface FocusTodo {
  id: string;
  text: string;
  completed: boolean;
}

interface PersistedSanctuaryState {
  customItems: MotivationItem[];
  selectedImageId: string;
  imageDisplayMode: ImageDisplayMode;
  sanctuaryTheme: SanctuaryTheme;
  quoteIndex: number;
  ambientSound: AmbientSoundType;
  todos: FocusTodo[];
}

interface FocusSanctuaryContextValue {
  allItems: MotivationItem[];
  selectedImage: MotivationItem;
  imageDisplayMode: ImageDisplayMode;
  sanctuaryTheme: SanctuaryTheme;
  currentQuote: { text: string; author: string };
  ambientSound: AmbientSoundType;
  todos: FocusTodo[];
  uploadError: string | null;
  selectImage: (id: string) => void;
  setImageDisplayMode: (mode: ImageDisplayMode) => void;
  setSanctuaryTheme: (theme: SanctuaryTheme) => void;
  cycleQuote: () => void;
  setAmbientSound: (sound: AmbientSoundType) => void;
  addCustomImage: (file: File, category: MotivationCategory, title?: string) => void;
  replaceCustomImage: (id: string, file: File) => void;
  removeCustomImage: (id: string) => void;
  clearUploadError: () => void;
  addTodo: (text: string) => void;
  toggleTodo: (id: string) => void;
  deleteTodo: (id: string) => void;
}

const SANCTUARY_STORAGE_KEY = "study_intellectual_focus_sanctuary_v1";
const MAX_UPLOAD_BYTES = 1.5 * 1024 * 1024; // 1.5 MB safe localStorage budget

const FocusSanctuaryContext = createContext<
  FocusSanctuaryContextValue | undefined
>(undefined);

export function FocusSanctuaryProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const [isHydrated, setIsHydrated] = useState(false);
  const [customItems, setCustomItems] = useState<MotivationItem[]>([]);
  const [selectedImageId, setSelectedImageId] = useState<string>(
    BUILT_IN_GALLERY[0].id
  );
  const [imageDisplayMode, setImageDisplayMode] =
    useState<ImageDisplayMode>("card");
  const [sanctuaryTheme, setSanctuaryTheme] =
    useState<SanctuaryTheme>("light");
  const [quoteIndex, setQuoteIndex] = useState<number>(0);
  const [ambientSound, setAmbientSound] = useState<AmbientSoundType>("off");
  const [todos, setTodos] = useState<FocusTodo[]>([
    { id: "todo-1", text: "Review key concepts for today", completed: false },
    { id: "todo-2", text: "Complete one distraction-free focus block", completed: false },
  ]);
  const [uploadError, setUploadError] = useState<string | null>(null);

  // Audio nodes for optional subtle Web Audio ambient sound
  const audioNodesRef = useRef<{
    ctx: AudioContext | null;
    stopFn: (() => void) | null;
  }>({ ctx: null, stopFn: null });

  // Hydrate from localStorage
  useEffect(() => {
    const restore = window.requestAnimationFrame(() => {
      try {
        const raw = window.localStorage.getItem(SANCTUARY_STORAGE_KEY);
        if (raw) {
          const parsed: PersistedSanctuaryState = JSON.parse(raw);
          if (Array.isArray(parsed.customItems)) {
            setCustomItems(parsed.customItems);
          }
          if (parsed.selectedImageId) {
            setSelectedImageId(parsed.selectedImageId);
          }
          if (parsed.imageDisplayMode) {
            setImageDisplayMode(parsed.imageDisplayMode);
          }
          if (parsed.sanctuaryTheme) {
            setSanctuaryTheme(parsed.sanctuaryTheme);
          }
          if (typeof parsed.quoteIndex === "number") {
            setQuoteIndex(parsed.quoteIndex % STUDY_QUOTES.length);
          }
          if (parsed.ambientSound) {
            setAmbientSound(parsed.ambientSound);
          }
          if (Array.isArray(parsed.todos)) {
            setTodos(parsed.todos);
          }
        }
      } catch {
        // Ignore malformed storage
      } finally {
        setIsHydrated(true);
      }
    });
    return () => window.cancelAnimationFrame(restore);
  }, []);

  // Persist to localStorage
  useEffect(() => {
    if (!isHydrated) return;
    const snapshot: PersistedSanctuaryState = {
      customItems,
      selectedImageId,
      imageDisplayMode,
      sanctuaryTheme,
      quoteIndex,
      ambientSound,
      todos,
    };
    try {
      window.localStorage.setItem(
        SANCTUARY_STORAGE_KEY,
        JSON.stringify(snapshot)
      );
    } catch {
      const id = window.setTimeout(() => setUploadError(
        "Storage limit reached. Try removing a custom image to free space."
      ), 0);
      return () => window.clearTimeout(id);
    }
  }, [
    isHydrated,
    customItems,
    selectedImageId,
    imageDisplayMode,
    sanctuaryTheme,
    quoteIndex,
    ambientSound,
    todos,
  ]);

  // Manage optional ambient audio
  useEffect(() => {
    // Clean up previous sound
    if (audioNodesRef.current.stopFn) {
      audioNodesRef.current.stopFn();
      audioNodesRef.current.stopFn = null;
    }

    if (!isHydrated || ambientSound === "off") return;

    try {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext })
          .webkitAudioContext;
      const ctx = new AudioCtx();

      if (ambientSound === "warm_drone") {
        const osc1 = ctx.createOscillator();
        const osc2 = ctx.createOscillator();
        const filter = ctx.createBiquadFilter();
        const gain = ctx.createGain();

        osc1.type = "sine";
        osc1.frequency.setValueAtTime(174, ctx.currentTime);
        osc2.type = "triangle";
        osc2.frequency.setValueAtTime(261.63, ctx.currentTime);

        filter.type = "lowpass";
        filter.frequency.setValueAtTime(420, ctx.currentTime);

        gain.gain.setValueAtTime(0.03, ctx.currentTime);

        osc1.connect(filter);
        osc2.connect(filter);
        filter.connect(gain);
        gain.connect(ctx.destination);

        osc1.start();
        osc2.start();

        audioNodesRef.current = {
          ctx,
          stopFn: () => {
            osc1.stop();
            osc2.stop();
            ctx.close();
          },
        };
      } else if (ambientSound === "gentle_rain") {
        // Soft filtered noise buffer for calm rain-like ambiance
        const bufferSize = ctx.sampleRate * 2;
        const noiseBuffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
        const output = noiseBuffer.getChannelData(0);
        for (let i = 0; i < bufferSize; i++) {
          output[i] = Math.random() * 2 - 1;
        }

        const whiteNoise = ctx.createBufferSource();
        whiteNoise.buffer = noiseBuffer;
        whiteNoise.loop = true;

        const filter = ctx.createBiquadFilter();
        filter.type = "bandpass";
        filter.frequency.setValueAtTime(700, ctx.currentTime);
        filter.Q.setValueAtTime(0.6, ctx.currentTime);

        const gain = ctx.createGain();
        gain.gain.setValueAtTime(0.035, ctx.currentTime);

        whiteNoise.connect(filter);
        filter.connect(gain);
        gain.connect(ctx.destination);
        whiteNoise.start();

        audioNodesRef.current = {
          ctx,
          stopFn: () => {
            whiteNoise.stop();
            ctx.close();
          },
        };
      }
    } catch {
      // Ignore if browser blocks audio before user gesture
    }

    return () => {
      if (audioNodesRef.current.stopFn) {
        audioNodesRef.current.stopFn();
        audioNodesRef.current.stopFn = null;
      }
    };
  }, [isHydrated, ambientSound]);

  const allItems = useMemo(
    () => [...customItems, ...BUILT_IN_GALLERY],
    [customItems]
  );

  const selectedImage = useMemo(() => {
    return (
      allItems.find((item) => item.id === selectedImageId) || BUILT_IN_GALLERY[0]
    );
  }, [allItems, selectedImageId]);

  const selectImage = useCallback((id: string) => {
    setSelectedImageId(id);
  }, []);

  const cycleQuote = useCallback(() => {
    setQuoteIndex((prev) => (prev + 1) % STUDY_QUOTES.length);
  }, []);

  const readFileAsDataUrl = (
    file: File,
    onSuccess: (dataUrl: string) => void
  ) => {
    setUploadError(null);
    if (!file.type.startsWith("image/")) {
      setUploadError("Please choose a valid image file (PNG, JPG, WebP).");
      return;
    }
    if (file.size > MAX_UPLOAD_BYTES) {
      setUploadError(
        "Image must be 1.5 MB or smaller to save reliably in browser storage."
      );
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        onSuccess(reader.result);
      }
    };
    reader.onerror = () => {
      setUploadError("Could not read that image file. Please try another.");
    };
    reader.readAsDataURL(file);
  };

  const addCustomImage = useCallback(
    (file: File, category: MotivationCategory, title?: string) => {
      readFileAsDataUrl(file, (dataUrl) => {
        const newId = `custom-${Date.now()}`;
        const cleanTitle =
          title?.trim() || file.name.replace(/\.[^/.]+$/, "") || "My Study Card";
        const newItem: MotivationItem = {
          id: newId,
          title: cleanTitle,
          caption: "Uploaded personal inspiration",
          category,
          imageUrl: dataUrl,
          isCustom: true,
        };
        setCustomItems((prev) => [newItem, ...prev]);
        setSelectedImageId(newId);
      });
    },
    []
  );

  const replaceCustomImage = useCallback((id: string, file: File) => {
    readFileAsDataUrl(file, (dataUrl) => {
      setCustomItems((prev) =>
        prev.map((item) =>
          item.id === id
            ? {
                ...item,
                imageUrl: dataUrl,
                title: file.name.replace(/\.[^/.]+$/, "") || item.title,
              }
            : item
        )
      );
      setSelectedImageId(id);
    });
  }, []);

  const removeCustomImage = useCallback(
    (id: string) => {
      setCustomItems((prev) => prev.filter((item) => item.id !== id));
      if (selectedImageId === id) {
        setSelectedImageId(BUILT_IN_GALLERY[0].id);
      }
    },
    [selectedImageId]
  );

  const clearUploadError = useCallback(() => {
    setUploadError(null);
  }, []);

  const addTodo = useCallback((text: string) => {
    const trimmed = text.trim();
    if (!trimmed) return;
    setTodos((prev) => [
      ...prev,
      { id: `todo-${Date.now()}`, text: trimmed, completed: false },
    ]);
  }, []);

  const toggleTodo = useCallback((id: string) => {
    setTodos((prev) =>
      prev.map((todo) =>
        todo.id === id ? { ...todo, completed: !todo.completed } : todo
      )
    );
  }, []);

  const deleteTodo = useCallback((id: string) => {
    setTodos((prev) => prev.filter((todo) => todo.id !== id));
  }, []);

  return (
    <FocusSanctuaryContext.Provider
      value={{
        allItems,
        selectedImage,
        imageDisplayMode,
        sanctuaryTheme,
        currentQuote: STUDY_QUOTES[quoteIndex] || STUDY_QUOTES[0],
        ambientSound,
        todos,
        uploadError,
        selectImage,
        setImageDisplayMode,
        setSanctuaryTheme,
        cycleQuote,
        setAmbientSound,
        addCustomImage,
        replaceCustomImage,
        removeCustomImage,
        clearUploadError,
        addTodo,
        toggleTodo,
        deleteTodo,
      }}
    >
      {children}
    </FocusSanctuaryContext.Provider>
  );
}

export function useFocusSanctuary() {
  const ctx = useContext(FocusSanctuaryContext);
  if (!ctx) {
    throw new Error(
      "useFocusSanctuary must be used within a FocusSanctuaryProvider"
    );
  }
  return ctx;
}
