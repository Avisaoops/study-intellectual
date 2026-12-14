"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  conceptsApi,
  ConceptDTO,
  ConceptRelationDTO,
  getAuthToken,
  relationsApi,
} from "@/lib/api";

const RELATION_TYPES = [
  { value: "related_to", label: "Related To" },
  { value: "prerequisite", label: "Prerequisite For" },
  { value: "part_of", label: "Part Of" },
  { value: "contrasts_with", label: "Contrasts With" },
];

export default function KnowledgeGraphPage() {
  const [hasToken, setHasToken] = useState<boolean>(false);
  const [concepts, setConcepts] = useState<ConceptDTO[]>([]);
  const [relations, setRelations] = useState<ConceptRelationDTO[]>([]);
  const [selectedConceptId, setSelectedConceptId] = useState<number | null>(
    null
  );

  const [sourceId, setSourceId] = useState<string>("");
  const [targetId, setTargetId] = useState<string>("");
  const [relationType, setRelationType] = useState<string>("related_to");

  const [loading, setLoading] = useState<boolean>(false);
  const [saving, setSaving] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  const loadGraphData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [conceptList, relationList] = await Promise.all([
        conceptsApi.list(),
        relationsApi.list(),
      ]);
      setConcepts(conceptList);
      setRelations(relationList);

      if (conceptList.length > 0) {
        setSelectedConceptId((prev) => prev ?? conceptList[0].id);
        setSourceId((prev) => prev || String(conceptList[0].id));
        if (conceptList.length > 1) {
          setTargetId((prev) => prev || String(conceptList[1].id));
        }
      }
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to load knowledge graph"
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const token = getAuthToken();
    if (token) {
      setHasToken(true);
      void loadGraphData();
    }
  }, [loadGraphData]);

  const nodePositions = useMemo(() => {
    const map = new Map<number, { x: number; y: number }>();
    const count = concepts.length;
    if (count === 0) return map;

    const cx = 360;
    const cy = 240;
    const radius = count === 1 ? 0 : Math.min(180, 90 + count * 14);

    concepts.forEach((concept, index) => {
      const angle = (2 * Math.PI * index) / count - Math.PI / 2;
      map.set(concept.id, {
        x: cx + radius * Math.cos(angle),
        y: cy + radius * Math.sin(angle),
      });
    });

    return map;
  }, [concepts]);

  const selectedConcept = useMemo(
    () => concepts.find((c) => c.id === selectedConceptId) ?? null,
    [concepts, selectedConceptId]
  );

  const connectedRelations = useMemo(() => {
    if (!selectedConceptId) return relations;
    return relations.filter(
      (r) =>
        r.source_concept === selectedConceptId ||
        r.target_concept === selectedConceptId
    );
  }, [relations, selectedConceptId]);

  async function handleCreateRelation(e: React.FormEvent) {
    e.preventDefault();
    const src = Number(sourceId);
    const tgt = Number(targetId);

    if (!src || !tgt) {
      setError("Please select both a source and target concept.");
      return;
    }
    if (src === tgt) {
      setError("A concept cannot be linked to itself.");
      return;
    }

    setSaving(true);
    setError(null);
    try {
      await relationsApi.create({
        source_concept: src,
        target_concept: tgt,
        relation_type: relationType,
      });
      await loadGraphData();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to create relation"
      );
    } finally {
      setSaving(false);
    }
  }

  async function handleDeleteRelation(relationId: number) {
    setError(null);
    try {
      await relationsApi.remove(relationId);
      setRelations((prev) => prev.filter((r) => r.id !== relationId));
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to delete relation"
      );
    }
  }

  return (
    <main className="mx-auto max-w-6xl space-y-6 p-6">
      <header className="flex flex-wrap items-center justify-between gap-4 border-b pb-4">
        <div>
          <h1 className="text-2xl font-bold">Knowledge Graph</h1>
          <p className="text-sm text-neutral-600">
            Visualize and connect concepts across your courses.
          </p>
        </div>
        <Link
          href="/courses"
          className="rounded border px-3 py-1.5 text-sm hover:bg-neutral-100"
        >
          Back to Courses
        </Link>
      </header>

      {error && (
        <div
          role="alert"
          className="rounded border border-red-300 bg-red-50 p-3 text-sm text-red-800"
        >
          {error}
        </div>
      )}

      {!hasToken ? (
        <div className="rounded-lg border p-6 text-sm">
          <p className="mb-3 text-neutral-700">
            Sign in on the Courses page first so your API token is active.
          </p>
          <Link
            href="/courses"
            className="inline-block rounded bg-neutral-900 px-4 py-2 text-white"
          >
            Go to Sign In
          </Link>
        </div>
      ) : loading ? (
        <p className="text-sm text-neutral-600">Loading knowledge graph...</p>
      ) : concepts.length === 0 ? (
        <div className="rounded-lg border p-6 text-sm">
          <p className="mb-3 text-neutral-700">
            You do not have any concepts yet. Create at least two concepts first
            to build connections.
          </p>
          <Link
            href="/courses"
            className="inline-block rounded bg-neutral-900 px-4 py-2 text-white"
          >
            Add Concepts
          </Link>
        </div>
      ) : (
        <div className="grid gap-6 lg:grid-cols-3">
          <section className="rounded-lg border bg-neutral-50 p-4 lg:col-span-2">
            <div className="mb-2 flex items-center justify-between text-xs text-neutral-500">
              <span>
                {concepts.length} concepts · {relations.length} connections
              </span>
              <span>Click a node to inspect</span>
            </div>

            <svg
              viewBox="0 0 720 480"
              className="h-[440px] w-full rounded border bg-white"
            >
              <defs>
                <marker
                  id="arrow"
                  viewBox="0 0 10 10"
                  refX="22"
                  refY="5"
                  markerWidth="6"
                  markerHeight="6"
                  orient="auto-start-reverse"
                >
                  <path d="M 0 0 L 10 5 L 0 10 z" fill="#737373" />
                </marker>
              </defs>

              {relations.map((rel) => {
                const start = nodePositions.get(rel.source_concept);
                const end = nodePositions.get(rel.target_concept);
                if (!start || !end) return null;

                const isHighlighted =
                  selectedConceptId === rel.source_concept ||
                  selectedConceptId === rel.target_concept;

                const midX = (start.x + end.x) / 2;
                const midY = (start.y + end.y) / 2;

                return (
                  <g key={rel.id}>
                    <line
                      x1={start.x}
                      y1={start.y}
                      x2={end.x}
                      y2={end.y}
                      stroke={isHighlighted ? "#171717" : "#d4d4d4"}
                      strokeWidth={isHighlighted ? 2 : 1.5}
                      markerEnd="url(#arrow)"
                    />
                    <text
                      x={midX}
                      y={midY - 4}
                      textAnchor="middle"
                      fontSize="10"
                      fill="#525252"
                    >
                      {rel.relation_type}
                    </text>
                  </g>
                );
              })}

              {concepts.map((concept) => {
                const pos = nodePositions.get(concept.id);
                if (!pos) return null;
                const isSelected = concept.id === selectedConceptId;

                return (
                  <g
                    key={concept.id}
                    onClick={() => setSelectedConceptId(concept.id)}
                    className="cursor-pointer"
                  >
                    <circle
                      cx={pos.x}
                      cy={pos.y}
                      r={isSelected ? 22 : 18}
                      fill={isSelected ? "#171717" : "#f5f5f4"}
                      stroke="#171717"
                      strokeWidth={isSelected ? 2.5 : 1.5}
                    />
                    <text
                      x={pos.x}
                      y={pos.y + 34}
                      textAnchor="middle"
                      fontSize="12"
                      fontWeight={isSelected ? "600" : "400"}
                      fill="#171717"
                    >
                      {concept.title.length > 20
                        ? `${concept.title.slice(0, 19)}…`
                        : concept.title}
                    </text>
                  </g>
                );
              })}
            </svg>
          </section>

          <aside className="space-y-4">
            <form
              onSubmit={handleCreateRelation}
              className="space-y-3 rounded-lg border p-4 text-sm"
            >
              <h2 className="font-semibold">Link Two Concepts</h2>

              <div className="space-y-1">
                <label className="block text-xs font-medium text-neutral-600">
                  Source Concept
                </label>
                <select
                  value={sourceId}
                  onChange={(e) => setSourceId(e.target.value)}
                  className="w-full rounded border bg-white px-2.5 py-1.5"
                >
                  {concepts.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.title}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1">
                <label className="block text-xs font-medium text-neutral-600">
                  Relationship Type
                </label>
                <select
                  value={relationType}
                  onChange={(e) => setRelationType(e.target.value)}
                  className="w-full rounded border bg-white px-2.5 py-1.5"
                >
                  {RELATION_TYPES.map((rt) => (
                    <option key={rt.value} value={rt.value}>
                      {rt.label}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1">
                <label className="block text-xs font-medium text-neutral-600">
                  Target Concept
                </label>
                <select
                  value={targetId}
                  onChange={(e) => setTargetId(e.target.value)}
                  className="w-full rounded border bg-white px-2.5 py-1.5"
                >
                  {concepts.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.title}
                    </option>
                  ))}
                </select>
              </div>

              <button
                type="submit"
                disabled={saving || concepts.length < 2}
                className="w-full rounded bg-neutral-900 px-3 py-2 text-xs font-medium text-white disabled:opacity-50"
              >
                {saving ? "Linking..." : "Create Connection"}
              </button>
            </form>

            <section className="space-y-2 rounded-lg border p-4 text-sm">
              <h2 className="font-semibold">
                {selectedConcept
                  ? `Connections for "${selectedConcept.title}"`
                  : "All Connections"}
              </h2>

              {selectedConcept && (
                <p className="text-xs text-neutral-600">
                  {selectedConcept.definition}
                </p>
              )}

              {connectedRelations.length === 0 ? (
                <p className="text-xs text-neutral-500">
                  No links attached to this concept yet.
                </p>
              ) : (
                <ul className="space-y-2 pt-1">
                  {connectedRelations.map((rel) => (
                    <li
                      key={rel.id}
                      className="flex items-center justify-between gap-2 rounded border p-2 text-xs"
                    >
                      <span>
                        <strong>{rel.source_title}</strong> →{" "}
                        <em>{rel.relation_type}</em> →{" "}
                        <strong>{rel.target_title}</strong>
                      </span>
                      <button
                        type="button"
                        onClick={() => handleDeleteRelation(rel.id)}
                        className="rounded border px-2 py-0.5 text-red-700 hover:bg-red-50"
                      >
                        Remove
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </aside>
        </div>
      )}
    </main>
  );
}