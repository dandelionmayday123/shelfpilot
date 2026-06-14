"use client";

import type { DataUIPart } from "ai";
import type { Dispatch, SetStateAction } from "react";
import type { CustomUIDataTypes } from "@/lib/types";

export type ArtifactKind = "text" | "code" | "image" | "sheet";

type StreamArtifact = {
  title: string;
  documentId: string;
  kind: ArtifactKind;
  content: string;
  isVisible: boolean;
  status: "streaming" | "idle";
  boundingBox: {
    top: number;
    left: number;
    width: number;
    height: number;
  };
};

export type ArtifactStreamDefinition = {
  kind: ArtifactKind;
  onStreamPart: (args: {
    streamPart: DataUIPart<CustomUIDataTypes>;
    setArtifact: Dispatch<SetStateAction<StreamArtifact>>;
    setMetadata: Dispatch<SetStateAction<unknown>>;
  }) => void;
};

/**
 * Stream-only artifact handlers for DataStreamHandler.
 * Intentionally excludes UI, editors, and actions from artifact.tsx.
 */
export const artifactDefinitions: ArtifactStreamDefinition[] = [
  {
    kind: "text",
    onStreamPart: ({ streamPart, setMetadata, setArtifact }) => {
      if (streamPart.type === "data-suggestion") {
        setMetadata((metadata: unknown) => {
          const current = metadata as { suggestions: unknown[] };
          return {
            suggestions: [...current.suggestions, streamPart.data],
          };
        });
      }

      if (streamPart.type === "data-textDelta") {
        setArtifact((draftArtifact) => ({
          ...draftArtifact,
          content: draftArtifact.content + streamPart.data,
          isVisible:
            draftArtifact.status === "streaming" &&
            draftArtifact.content.length > 400 &&
            draftArtifact.content.length < 450
              ? true
              : draftArtifact.isVisible,
          status: "streaming",
        }));
      }
    },
  },
  {
    kind: "code",
    onStreamPart: ({ streamPart, setArtifact }) => {
      if (streamPart.type === "data-codeDelta") {
        setArtifact((draftArtifact) => ({
          ...draftArtifact,
          content: streamPart.data,
          isVisible:
            draftArtifact.status === "streaming" &&
            draftArtifact.content.length > 300 &&
            draftArtifact.content.length < 310
              ? true
              : draftArtifact.isVisible,
          status: "streaming",
        }));
      }
    },
  },
  {
    kind: "image",
    onStreamPart: ({ streamPart, setArtifact }) => {
      if (streamPart.type === "data-imageDelta") {
        setArtifact((draftArtifact) => ({
          ...draftArtifact,
          content: streamPart.data,
          isVisible: true,
          status: "streaming",
        }));
      }
    },
  },
  {
    kind: "sheet",
    onStreamPart: ({ streamPart, setArtifact }) => {
      if (streamPart.type === "data-sheetDelta") {
        setArtifact((draftArtifact) => ({
          ...draftArtifact,
          content: streamPart.data,
          isVisible: true,
          status: "streaming",
        }));
      }
    },
  },
];
