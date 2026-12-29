"use client";
import { useLanguage } from "@/context/Language";

import { useStudyData } from "@/lib/useStudyData";

import React, { useCallback, useMemo, useState } from "react";
import Link from "next/link";
import {
  conceptsApi,
  ConceptDTO,
  ConceptRelationDTO,
  relationsApi,
} from "@/lib/api";

const colors = [
  "#38856f",
  "#c48530",
  "#6989cc",
  "#c7696f",
  "#9872be",
  "#549fa6",
];
const RELATION_TYPES = [
  { value: "caused_by", label: "Caused by" },
  { value: "example_of", label: "Example of" },
  { value: "related_to", label: "Related To" },
  { value: "prerequisite", label: "Prerequisite For" },
  { value: "part_of", label: "Part Of" },
  { value: "contrasts_with", label: "Contrasts With" },
];

export default function KnowledgeGraphPage() {
  const ui = useLanguage();
  const [concepts, setConcepts] = useState<ConceptDTO[]>([]);
  const [relations, setRelations] = useState<ConceptRelationDTO[]>([]);
  const [selectedConceptId, setSelectedConceptId] = useState<number | null>(
    null,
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
        err instanceof Error ? err.message : "Failed to load knowledge graph",
      );
    } finally {
      setLoading(false);
    }
  }, []);

  const hasToken = useStudyData(loadGraphData);

  const [zoom, setZoom] = useState(1);
  const [filter, setFilter] = useState("");
  const radius = concepts.length < 2 ? 0 : Math.max(130, concepts.length * 25);
  const width = Math.max(490, radius * 2 + 180);
  const height = Math.max(340, radius * 2 + 140);
  const nodePositions = useMemo(() => {
    const map = new Map<number, { x: number; y: number }>();
    const count = concepts.length;
    if (count === 0) return map;

    const cx = width / 2;
    const cy = height / 2;
    concepts.forEach((concept, index) => {
      const angle = (2 * Math.PI * index) / count - Math.PI / 2;
      map.set(concept.id, {
        x: cx + radius * Math.cos(angle),
        y: cy + radius * Math.sin(angle),
      });
    });

    return map;
  }, [concepts, width, height, radius]);

  const selectedConcept = useMemo(
    () => concepts.find((c) => c.id === selectedConceptId) ?? null,
    [concepts, selectedConceptId],
  );

  const connectedRelations = useMemo(() => {
    if (!selectedConceptId) return relations;
    return relations.filter(
      (r) =>
        r.source_concept === selectedConceptId ||
        r.target_concept === selectedConceptId,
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
        err instanceof Error ? err.message : "Failed to create relation",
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
        err instanceof Error ? err.message : "Failed to delete relation",
      );
    }
  }

  return (
    <main className="mx-auto max-w-6xl space-y-6 p-6">
      <header className="flex flex-wrap items-center justify-between gap-4 border-b pb-4">
        <div>
          <h1 className="text-2xl font-bold">{ui.tr("Knowledge Graph")}</h1>
          <p className="text-sm text-neutral-600">
            {ui.tr(
              "Visualize and connect concepts across your learning spaces.",
            )}{" "}
          </p>
        </div>
        <Link
          href="/courses"
          className="rounded border px-3 py-1.5 text-sm hover:bg-neutral-100"
        >
          {ui.tr("Back to Library")}{" "}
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
            {ui.tr("Sign in to access your study materials.")}{" "}
          </p>
          <Link
            href="/login"
            className="inline-block rounded bg-neutral-900 px-4 py-2 text-white"
          >
            {ui.tr("Go to Sign In")}{" "}
          </Link>
        </div>
      ) : loading ? (
        <p className="text-sm text-neutral-600">
          {ui.tr("Loading knowledge graph...")}
        </p>
      ) : concepts.length === 0 ? (
        <div className="rounded-lg border p-6 text-sm">
          <p className="mb-3 text-neutral-700">
            {ui.tr(
              "You do not have any concepts yet. Create at least two concepts first to build connections.",
            )}{" "}
          </p>
          <Link
            href="/courses"
            className="inline-block rounded bg-neutral-900 px-4 py-2 text-white"
          >
            {ui.tr("Add Concepts")}{" "}
          </Link>
        </div>
      ) : (
        <div className="grid gap-6 lg:grid-cols-3">
          <section className="map-panel lg:col-span-2">
            <div className="map-tools">
              <select
                aria-label={ui.tr("Inspect concept")}
                value={selectedConceptId ?? ""}
                onChange={(e) =>
                  setSelectedConceptId(Number(e.target.value) || null)
                }
              >
                <option value="">
                  {ui.tr("All concepts (")}
                  {ui.num(concepts.length)})
                </option>
                {concepts.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.title}
                  </option>
                ))}
              </select>
              <button
                aria-label={ui.tr("Zoom out")}
                disabled={zoom <= 0.75}
                onClick={() => setZoom(zoom - 0.25)}
              >
                −
              </button>
              <button
                aria-label={ui.tr("Reset zoom")}
                onClick={() => setZoom(1)}
              >
                {zoom * 100}%
              </button>
              <button
                aria-label={ui.tr("Zoom in")}
                disabled={zoom >= 2}
                onClick={() => setZoom(zoom + 0.25)}
              >
                +
              </button>
            </div>
            <div className="map-scroll">
              <svg
                aria-label={ui.tr("Concept connections")}
                viewBox={`0 0 ${width} ${height}`}
                style={{
                  width: `${zoom * 100}%`,
                  minWidth: width * zoom * 0.82,
                }}
              >
                <defs>
                  {colors.map((color, i) => (
                    <marker
                      key={color}
                      id={`tip-${i}`}
                      markerWidth="9"
                      markerHeight="9"
                      refX="8"
                      refY="4"
                      orient="auto"
                      markerUnits="userSpaceOnUse"
                    >
                      <path d="M0 0L8 4 0 8Z" fill={color} />
                    </marker>
                  ))}
                </defs>
                {relations.map((rel) => {
                  const a = nodePositions.get(rel.source_concept);
                  const b = nodePositions.get(rel.target_concept);
                  if (!a || !b || (filter && filter !== rel.relation_type))
                    return null;
                  const i = Math.max(
                    0,
                    RELATION_TYPES.findIndex(
                      (t) => t.value === rel.relation_type,
                    ),
                  );
                  const angle = Math.atan2(b.y - a.y, b.x - a.x);
                  const active =
                    !selectedConceptId ||
                    [rel.source_concept, rel.target_concept].includes(
                      selectedConceptId,
                    );
                  return (
                    <line
                      key={rel.id}
                      x1={a.x}
                      y1={a.y}
                      x2={b.x - 25 * Math.cos(angle)}
                      y2={b.y - 25 * Math.sin(angle)}
                      stroke={colors[i]}
                      opacity={active ? 1 : 0.22}
                      strokeWidth={active ? 3 : 2}
                      markerEnd={`url(#tip-${i})`}
                    >
                      <title>{ui.tr(RELATION_TYPES[i].label)}</title>
                    </line>
                  );
                })}
                {concepts.map((c) => {
                  const pos = nodePositions.get(c.id);
                  if (!pos) return null;
                  const active = c.id === selectedConceptId;
                  const select = () =>
                    setSelectedConceptId(active ? null : c.id);
                  return (
                    <g
                      key={c.id}
                      role="button"
                      tabIndex={0}
                      aria-label={c.title}
                      aria-pressed={active}
                      transform={`translate(${pos.x} ${pos.y})`}
                      onClick={select}
                      onKeyDown={(e) => {
                        if (["Enter", " "].includes(e.key)) {
                          e.preventDefault();
                          select();
                        }
                      }}
                    >
                      <title>{c.title}</title>
                      <circle r="22" strokeWidth="2" />
                      <text textAnchor="middle" y="6" fontSize="17">
                        {c.title.slice(0, 1).toUpperCase()}
                      </text>
                      <text
                        className="node-label"
                        y={pos.y < height / 2 ? -32 : 43}
                        textAnchor="middle"
                        fontSize="14"
                      >
                        {c.title.length > 18
                          ? c.title.slice(0, 16) + "…"
                          : c.title}
                      </text>
                    </g>
                  );
                })}
              </svg>
            </div>
            <div className="legend" aria-label={ui.tr("Filter connections")}>
              {RELATION_TYPES.map((type, i) => (
                <button
                  key={type.value}
                  aria-pressed={filter === type.value}
                  onClick={() =>
                    setFilter(filter === type.value ? "" : type.value)
                  }
                >
                  <i style={{ background: colors[i] }} />
                  {ui.tr(type.label)}
                </button>
              ))}
            </div>
            {selectedConcept && (
              <div className="map-note">
                <strong>{selectedConcept.title}</strong>
                <p>{selectedConcept.definition}</p>
              </div>
            )}
          </section>

          <aside className="space-y-4">
            <form
              onSubmit={handleCreateRelation}
              className="space-y-3 rounded-lg border p-4 text-sm"
            >
              <h2 className="font-semibold">{ui.tr("Link Two Concepts")}</h2>

              <div className="space-y-1">
                <label className="block text-xs font-medium text-neutral-600">
                  {ui.tr("Source Concept")}{" "}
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
                  {ui.tr("Relationship Type")}{" "}
                </label>
                <select
                  value={relationType}
                  onChange={(e) => setRelationType(e.target.value)}
                  className="w-full rounded border bg-white px-2.5 py-1.5"
                >
                  {RELATION_TYPES.map((rt) => (
                    <option key={rt.value} value={rt.value}>
                      {ui.tr(rt.label)}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1">
                <label className="block text-xs font-medium text-neutral-600">
                  {ui.tr("Target Concept")}{" "}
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
                {saving ? ui.tr("Linking...") : ui.tr("Create Connection")}
              </button>
            </form>

            <section className="space-y-2 rounded-lg border p-4 text-sm">
              <h2 className="font-semibold">
                {selectedConcept
                  ? `${ui.tr("Connections for")} "${selectedConcept.title}"`
                  : ui.tr("All Connections")}
              </h2>

              {selectedConcept && (
                <p className="text-xs text-neutral-600">
                  {selectedConcept.definition}
                </p>
              )}

              {connectedRelations.length === 0 ? (
                <p className="text-xs text-neutral-500">
                  {ui.tr("No links attached to this concept yet.")}{" "}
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
                        {ui.tr("Remove")}{" "}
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
