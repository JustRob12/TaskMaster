"use client";

import { useEffect, useRef, useState, type DragEvent } from "react";
import {
  ArrowLeft,
  ArrowRight,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  GripVertical,
  Circle,
  Loader2,
  MoreHorizontal,
  Pencil,
  Plus,
  Trash2,
} from "lucide-react";
import {
  getOptionDotClass,
  getStatusTint,
  sortTasksByPosition,
  STATUS_COLOR_CHOICES,
  type TaskItem,
  type TaskOption,
  type TaskPatch,
} from "@/lib/tasks";
import { DueDateChip, OptionBadge, PriorityFlag } from "./TaskBits";

const NO_STATUS = "__none__";

interface TaskBoardProps {
  tasks: TaskItem[];
  briefSources: TaskOption[];
  taskTypes: TaskOption[];
  taskStatuses: TaskOption[]; // already sorted by position
  loading: boolean;
  isDoneStatus: (statusId: string | null) => boolean;
  onOpenTask: (taskId: string) => void;
  onNewTask: (statusId: string | null) => void;
  onUpdateTask: (taskId: string, patch: TaskPatch) => Promise<void>;
  onToggleComplete: (task: TaskItem) => void;
  onCreateStatus: (name: string) => Promise<void>;
  onRenameStatus: (statusId: string, name: string) => Promise<boolean>;
  onDeleteStatus: (statusId: string) => Promise<boolean>;
  onUpdateStatus: (
    statusId: string,
    patch: Partial<Pick<TaskOption, "is_complete" | "color">>
  ) => Promise<void>;
  onMoveStatus: (statusId: string, direction: -1 | 1) => Promise<void>;
  onReorderStatus: (statusId: string, toIndex: number) => Promise<void>;
}

interface DropTarget {
  columnId: string;
  index: number;
}

/** Trello / ClickUp-style Kanban board grouped by Status with drag-and-drop. */
export function TaskBoard({
  tasks,
  briefSources,
  taskTypes,
  taskStatuses,
  loading,
  isDoneStatus,
  onOpenTask,
  onNewTask,
  onUpdateTask,
  onToggleComplete,
  onCreateStatus,
  onRenameStatus,
  onDeleteStatus,
  onUpdateStatus,
  onMoveStatus,
  onReorderStatus,
}: TaskBoardProps) {
  const [draggingId, setDraggingId] = useState<string | null>(null);
  const [dropTarget, setDropTarget] = useState<DropTarget | null>(null);
  const scrollerRef = useRef<HTMLDivElement>(null);
  const [canScrollLeft, setCanScrollLeft] = useState(false);
  const [canScrollRight, setCanScrollRight] = useState(false);
  const [panning, setPanning] = useState(false);
  // Status column drag-and-drop (hold the column header and drag)
  const [draggingColumnId, setDraggingColumnId] = useState<string | null>(null);
  const [columnInsertIndex, setColumnInsertIndex] = useState<number | null>(null);

  function finishColumnDrop() {
    const id = draggingColumnId;
    const insert = columnInsertIndex;
    setDraggingColumnId(null);
    setColumnInsertIndex(null);
    if (!id || insert == null) return;
    const from = taskStatuses.findIndex((st) => st.id === id);
    if (from < 0) return;
    const to = insert > from ? insert - 1 : insert;
    if (to !== from) void onReorderStatus(id, to);
  }

  // Show/hide the ‹ › buttons depending on scroll position and board width
  useEffect(() => {
    const el = scrollerRef.current;
    if (!el) return;
    function update() {
      if (!el) return;
      setCanScrollLeft(el.scrollLeft > 4);
      setCanScrollRight(el.scrollLeft + el.clientWidth < el.scrollWidth - 4);
    }
    update();
    el.addEventListener("scroll", update, { passive: true });
    const ro = new ResizeObserver(update);
    ro.observe(el);
    if (el.firstElementChild) ro.observe(el.firstElementChild);
    return () => {
      el.removeEventListener("scroll", update);
      ro.disconnect();
    };
  }, [loading]);

  function scrollByColumns(direction: -1 | 1) {
    const el = scrollerRef.current;
    if (!el) return;
    el.scrollBy({ left: direction * Math.max(304, el.clientWidth * 0.8), behavior: "smooth" });
  }

  // Trello-style: click and drag on empty board space to pan left/right
  function handlePanStart(e: React.MouseEvent<HTMLDivElement>) {
    if (e.button !== 0) return;
    const target = e.target as HTMLElement;
    if (target.closest("[data-board-card], [data-column-handle], button, input, textarea, select, a, [role='menu']")) return;
    const el = scrollerRef.current;
    if (!el) return;
    const startX = e.clientX;
    const startLeft = el.scrollLeft;
    let moved = false;
    function onMove(ev: MouseEvent) {
      const dx = ev.clientX - startX;
      if (!moved && Math.abs(dx) < 4) return;
      if (!moved) {
        moved = true;
        setPanning(true);
      }
      el!.scrollLeft = startLeft - dx;
    }
    function onUp() {
      window.removeEventListener("mousemove", onMove);
      window.removeEventListener("mouseup", onUp);
      setPanning(false);
    }
    window.addEventListener("mousemove", onMove);
    window.addEventListener("mouseup", onUp);
  }

  // While dragging a card near the edge, auto-scroll the board
  function handleEdgeAutoScroll(e: React.DragEvent<HTMLDivElement>) {
    const el = scrollerRef.current;
    if (!el || (!draggingId && !draggingColumnId)) return;
    const rect = el.getBoundingClientRect();
    const edge = 80;
    if (e.clientX < rect.left + edge) el.scrollLeft -= 16;
    else if (e.clientX > rect.right - edge) el.scrollLeft += 16;
  }

  const sourceMap = new Map(briefSources.map((s) => [s.id, s]));
  const typeMap = new Map(taskTypes.map((t) => [t.id, t]));
  const statusIds = new Set(taskStatuses.map((s) => s.id));

  const grouped = new Map<string, TaskItem[]>();
  for (const t of tasks) {
    const key = t.status_id && statusIds.has(t.status_id) ? t.status_id : NO_STATUS;
    const list = grouped.get(key) ?? [];
    list.push(t);
    grouped.set(key, list);
  }
  for (const [k, list] of grouped) grouped.set(k, sortTasksByPosition(list));

  const noStatusTasks = grouped.get(NO_STATUS) ?? [];
  const showNoStatus = noStatusTasks.length > 0 || taskStatuses.length === 0;

  function handleDrop(columnId: string) {
    if (!draggingId || !dropTarget) return;
    const target = dropTarget;
    const taskId = draggingId;
    setDraggingId(null);
    setDropTarget(null);

    const column = (grouped.get(columnId) ?? []).filter((t) => t.id !== taskId);
    const index = Math.min(target.index, column.length);
    const before = column[index - 1];
    const after = column[index];
    const beforePos = before?.position ?? null;
    const afterPos = after?.position ?? null;

    let position: number;
    if (beforePos == null && afterPos == null) position = 1024;
    else if (beforePos == null) position = (afterPos as number) - 1024;
    else if (afterPos == null) position = beforePos + 1024;
    else position = (beforePos + afterPos) / 2;

    const task = tasks.find((t) => t.id === taskId);
    if (!task) return;
    const newStatus = columnId === NO_STATUS ? null : columnId;
    const patch: TaskPatch = { position };
    if (task.status_id !== newStatus) patch.status_id = newStatus;
    void onUpdateTask(taskId, patch);
  }

  if (loading) {
    return (
      <div className="flex gap-4 overflow-hidden">
        {Array.from({ length: 4 }).map((_, i) => (
          <div key={i} className="w-72 shrink-0 space-y-2.5 rounded-xl bg-[var(--tm-f1f5f9)] p-3">
            <div className="h-4 w-24 animate-pulse rounded bg-slate-200" />
            {Array.from({ length: 3 - (i % 2) }).map((__, j) => (
              <div key={j} className="h-24 animate-pulse rounded-lg bg-[var(--tm-surface)]" />
            ))}
          </div>
        ))}
      </div>
    );
  }

  const columns: { id: string; status: TaskOption | null }[] = [
    ...(showNoStatus ? [{ id: NO_STATUS, status: null }] : []),
    ...taskStatuses.map((s) => ({ id: s.id, status: s })),
  ];

  return (
    <div className="relative -mx-4 sm:-mx-6 lg:-mx-8">
      {canScrollLeft && (
        <button
          type="button"
          onClick={() => scrollByColumns(-1)}
          aria-label="Scroll board left"
          className="absolute top-1/2 left-2 z-20 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full border border-[var(--tm-e2e8f0)] bg-[var(--tm-surface)]/95 text-[var(--tm-334155)] shadow-md backdrop-blur transition hover:bg-[var(--tm-surface)] hover:text-[var(--tm-2563eb)]"
        >
          <ChevronLeft className="h-5 w-5" />
        </button>
      )}
      {canScrollRight && (
        <button
          type="button"
          onClick={() => scrollByColumns(1)}
          aria-label="Scroll board right"
          className="absolute top-1/2 right-2 z-20 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full border border-[var(--tm-e2e8f0)] bg-[var(--tm-surface)]/95 text-[var(--tm-334155)] shadow-md backdrop-blur transition hover:bg-[var(--tm-surface)] hover:text-[var(--tm-2563eb)]"
        >
          <ChevronRight className="h-5 w-5" />
        </button>
      )}
      <div
        ref={scrollerRef}
        onMouseDown={handlePanStart}
        onDragOver={handleEdgeAutoScroll}
        className={`board-scroll overflow-x-auto overscroll-x-contain px-4 pb-4 sm:px-6 lg:px-8 ${
          panning ? "cursor-grabbing select-none" : "cursor-grab"
        }`}
      >
      <div className="flex min-h-[60vh] w-max items-start gap-4 pr-4">
        {columns.map(({ id, status }, colIndex) => {
          const colTasks = grouped.get(id) ?? [];
          const isDropCol = dropTarget?.columnId === id;
          const statusIndex = status ? taskStatuses.findIndex((st) => st.id === status.id) : -1;
          const isDraggedColumn = draggingColumnId === id;
          return (
            <div key={id} className="flex items-start gap-4">
            {draggingColumnId && columnInsertIndex === statusIndex && statusIndex >= 0 && (
              <div className="w-1 shrink-0 self-stretch rounded-full bg-[var(--tm-2563eb)]" aria-hidden="true" />
            )}
            <section
              key={id}
              aria-label={status?.name ?? "No Status"}
              className={`flex max-h-[calc(100vh-15rem)] w-[18rem] shrink-0 flex-col rounded-xl border bg-[var(--tm-surface)] transition-[colors,opacity] ${
                isDropCol ? "border-[var(--tm-2563eb)] ring-2 ring-[var(--tm-bfdbfe)]" : "border-[var(--tm-e2e8f0)]"
              } ${isDraggedColumn ? "opacity-40" : ""}`}
              style={{
                backgroundImage: getStatusTint(status?.color ?? "slate", isDropCol ? 0.24 : 0.16, isDropCol ? 0.08 : 0.04),
              }}
              onDragOver={(e) => {
                if (draggingColumnId) {
                  if (statusIndex < 0) return; // can't drop before "No Status"
                  e.preventDefault();
                  const rect = e.currentTarget.getBoundingClientRect();
                  const next = e.clientX > rect.left + rect.width / 2 ? statusIndex + 1 : statusIndex;
                  if (next !== columnInsertIndex) setColumnInsertIndex(next);
                  return;
                }
                if (!draggingId) return;
                e.preventDefault();
                if (dropTarget?.columnId !== id) {
                  setDropTarget({ columnId: id, index: colTasks.length });
                }
              }}
              onDrop={(e) => {
                e.preventDefault();
                if (draggingColumnId) {
                  finishColumnDrop();
                  return;
                }
                handleDrop(id);
              }}
            >
              <ColumnHeader
                status={status}
                onColumnDragStart={(e) => {
                  if (!status) return;
                  e.dataTransfer.effectAllowed = "move";
                  e.dataTransfer.setData("text/plain", `status:${status.id}`);
                  setDraggingColumnId(status.id);
                  setColumnInsertIndex(statusIndex);
                }}
                onColumnDragEnd={() => {
                  setDraggingColumnId(null);
                  setColumnInsertIndex(null);
                }}
                count={colTasks.length}
                isFirst={colIndex === (showNoStatus ? 1 : 0)}
                isLast={colIndex === columns.length - 1}
                onRename={onRenameStatus}
                onDelete={onDeleteStatus}
                onUpdate={onUpdateStatus}
                onMove={onMoveStatus}
              />

              <div className="flex-1 space-y-2 overflow-y-auto px-2 pb-2">
                {colTasks.map((task, index) => (
                  <div key={task.id}>
                    {isDropCol && dropTarget?.index === index && draggingId !== task.id && (
                      <DropLine />
                    )}
                    <BoardCard
                      task={task}
                      source={task.brief_source_id ? sourceMap.get(task.brief_source_id) : null}
                      type={task.type_id ? typeMap.get(task.type_id) : null}
                      isDone={isDoneStatus(task.status_id)}
                      dragging={draggingId === task.id}
                      onOpen={() => onOpenTask(task.id)}
                      onToggleComplete={() => onToggleComplete(task)}
                      onDragStart={(e) => {
                        e.dataTransfer.effectAllowed = "move";
                        e.dataTransfer.setData("text/plain", task.id);
                        setDraggingId(task.id);
                      }}
                      onDragEnd={() => {
                        setDraggingId(null);
                        setDropTarget(null);
                      }}
                      onDragOver={(e) => {
                        if (!draggingId) return;
                        e.preventDefault();
                        e.stopPropagation();
                        const rect = e.currentTarget.getBoundingClientRect();
                        const after = e.clientY > rect.top + rect.height / 2;
                        const nextIndex = after ? index + 1 : index;
                        if (
                          dropTarget?.columnId !== id ||
                          dropTarget.index !== nextIndex
                        ) {
                          setDropTarget({ columnId: id, index: nextIndex });
                        }
                      }}
                    />
                  </div>
                ))}
                {isDropCol && dropTarget && dropTarget.index >= colTasks.length && <DropLine />}

                {colTasks.length === 0 && !isDropCol && (
                  <p className="rounded-lg border border-dashed border-slate-300/80 bg-[var(--tm-surface)]/40 px-3 py-6 text-center text-xs text-[var(--tm-94a3b8)]">
                    Drop tasks here
                  </p>
                )}
              </div>

              <button
                type="button"
                onClick={() => onNewTask(id === NO_STATUS ? null : id)}
                className="m-2 mt-0 flex items-center gap-1.5 rounded-lg px-2 py-1.5 text-left text-xs font-medium text-[var(--tm-64748b)] transition-colors hover:bg-[var(--tm-surface)]/70 hover:text-[var(--tm-0f172a)]"
              >
                <Plus className="h-3.5 w-3.5" />
                Add task
              </button>
            </section>
            {draggingColumnId &&
              statusIndex === taskStatuses.length - 1 &&
              columnInsertIndex === taskStatuses.length && (
                <div className="w-1 shrink-0 self-stretch rounded-full bg-[var(--tm-2563eb)]" aria-hidden="true" />
              )}
            </div>
          );
        })}

        <AddStatusColumn onCreate={onCreateStatus} />
      </div>
      </div>
    </div>
  );
}

function DropLine() {
  return <div className="my-1 h-0.5 rounded-full bg-[var(--tm-2563eb)]" />;
}

function BoardCard({
  task,
  source,
  type,
  isDone,
  dragging,
  onOpen,
  onToggleComplete,
  onDragStart,
  onDragEnd,
  onDragOver,
}: {
  task: TaskItem;
  source: TaskOption | null | undefined;
  type: TaskOption | null | undefined;
  isDone: boolean;
  dragging: boolean;
  onOpen: () => void;
  onToggleComplete: () => void;
  onDragStart: (e: DragEvent<HTMLDivElement>) => void;
  onDragEnd: () => void;
  onDragOver: (e: DragEvent<HTMLDivElement>) => void;
}) {
  return (
    <div
      draggable
      onDragStart={onDragStart}
      onDragEnd={onDragEnd}
      onDragOver={onDragOver}
      onClick={onOpen}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          onOpen();
        }
      }}
      role="button"
      tabIndex={0}
      data-board-card
      className={`group cursor-pointer rounded-lg border border-[var(--tm-e2e8f0)] bg-[var(--tm-surface)] p-3 shadow-xs transition-all hover:border-[var(--tm-bfdbfe)] hover:shadow-sm focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--tm-2563eb)] ${
        dragging ? "rotate-1 opacity-40" : ""
      }`}
    >
      <div className="flex items-start gap-2">
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onToggleComplete();
          }}
          aria-label={isDone ? "Mark as not complete" : "Mark as complete"}
          title={isDone ? "Mark as not complete" : "Mark as complete"}
          className="mt-px shrink-0 text-[var(--tm-94a3b8)] transition-colors hover:text-emerald-600"
        >
          {isDone ? (
            <CheckCircle2 className="h-4 w-4 text-emerald-500" />
          ) : (
            <Circle className="h-4 w-4" />
          )}
        </button>
        <p
          className={`min-w-0 flex-1 text-sm leading-snug font-medium break-words ${
            isDone ? "text-[var(--tm-64748b)] line-through decoration-slate-300" : "text-[var(--tm-0f172a)]"
          }`}
        >
          {task.deliverable_name}
        </p>
      </div>

      {(source || type) && (
        <div className="mt-2 flex flex-wrap gap-1 pl-6">
          <OptionBadge option={source} size="xs" />
          <OptionBadge option={type} size="xs" />
        </div>
      )}

      {(task.priority || task.start_date || task.end_date || task.description) && (
        <div className="mt-2 flex flex-wrap items-center gap-2 pl-6">
          <DueDateChip task={task} isDone={isDone} />
          <PriorityFlag priority={task.priority} showLabel={false} />
          {task.description && (
            <span className="text-[11px] text-[var(--tm-94a3b8)]" title="Has notes">
              ≡ Notes
            </span>
          )}
        </div>
      )}
    </div>
  );
}

function ColumnHeader({
  status,
  onColumnDragStart,
  onColumnDragEnd,
  count,
  isFirst,
  isLast,
  onRename,
  onDelete,
  onUpdate,
  onMove,
}: {
  status: TaskOption | null;
  onColumnDragStart: (e: DragEvent<HTMLDivElement>) => void;
  onColumnDragEnd: () => void;
  count: number;
  isFirst: boolean;
  isLast: boolean;
  onRename: (id: string, name: string) => Promise<boolean>;
  onDelete: (id: string) => Promise<boolean>;
  onUpdate: TaskBoardProps["onUpdateStatus"];
  onMove: TaskBoardProps["onMoveStatus"];
}) {
  const [menuOpen, setMenuOpen] = useState(false);
  const [editing, setEditing] = useState(false);
  const [name, setName] = useState(status?.name ?? "");
  const [confirmDelete, setConfirmDelete] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!menuOpen) return;
    function onDown(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) {
        setMenuOpen(false);
        setConfirmDelete(false);
      }
    }
    document.addEventListener("mousedown", onDown);
    return () => document.removeEventListener("mousedown", onDown);
  }, [menuOpen]);

  async function saveName() {
    if (!status) return;
    const trimmed = name.trim();
    if (!trimmed || trimmed === status.name) {
      setEditing(false);
      setName(status.name);
      return;
    }
    const ok = await onRename(status.id, trimmed);
    if (ok) setEditing(false);
  }

  return (
    <div
      ref={ref}
      data-column-handle
      draggable={Boolean(status) && !editing && !menuOpen}
      onDragStart={onColumnDragStart}
      onDragEnd={onColumnDragEnd}
      title={status && !editing ? "Hold and drag to reorder" : undefined}
      className={`flex items-center justify-between gap-2 rounded-t-xl px-3 pt-3 pb-2 ${
        status && !editing ? "cursor-grab active:cursor-grabbing" : ""
      }`}
    >
      {editing && status ? (
        <input
          autoFocus
          value={name}
          onChange={(e) => setName(e.target.value)}
          onBlur={() => void saveName()}
          onKeyDown={(e) => {
            if (e.key === "Enter") void saveName();
            if (e.key === "Escape") {
              setEditing(false);
              setName(status.name);
            }
          }}
          className="min-w-0 flex-1 rounded-md border border-[var(--tm-2563eb)] bg-[var(--tm-surface)] px-2 py-0.5 text-xs font-semibold text-[var(--tm-0f172a)] focus:outline-none"
        />
      ) : (
        <div className="group/handle flex min-w-0 items-center gap-2">
          {status && (
            <GripVertical
              aria-hidden="true"
              className="-ml-1.5 h-3.5 w-3.5 shrink-0 text-[var(--tm-94a3b8)] opacity-40 transition-opacity group-hover/handle:opacity-100"
            />
          )}
          <span
            className={`h-2 w-2 shrink-0 rounded-full ${
              status ? getOptionDotClass(status.color) : "bg-slate-400"
            }`}
          />
          <h3 className="truncate text-xs font-semibold tracking-wide text-[var(--tm-0f172a)] uppercase">
            {status?.name ?? "No Status"}
          </h3>
          <span className="rounded-full bg-[var(--tm-surface)] px-1.5 py-px text-[11px] font-medium text-[var(--tm-64748b)]">
            {count}
          </span>
          {status?.is_complete && (
            <span title="Complete status">
              <CheckCircle2 className="h-3.5 w-3.5 text-emerald-500" />
            </span>
          )}
        </div>
      )}

      {status && (
        <div className="relative">
          <button
            type="button"
            onClick={() => setMenuOpen((p) => !p)}
            aria-label={`${status.name} column options`}
            className="rounded-md p-1 text-[var(--tm-64748b)] hover:bg-[var(--tm-surface)] hover:text-[var(--tm-0f172a)]"
          >
            <MoreHorizontal className="h-4 w-4" />
          </button>

          {menuOpen && (
            <div className="absolute right-0 z-40 mt-1 w-56 rounded-xl border border-[var(--tm-e2e8f0)] bg-[var(--tm-surface)] p-1.5 text-xs shadow-lg">
              <MenuItem
                icon={Pencil}
                label="Rename"
                onClick={() => {
                  setMenuOpen(false);
                  setName(status.name);
                  setEditing(true);
                }}
              />
              <MenuItem
                icon={CheckCircle2}
                label={status.is_complete ? "Unmark as complete status" : "Mark as complete status"}
                onClick={() => {
                  setMenuOpen(false);
                  void onUpdate(status.id, { is_complete: !status.is_complete });
                }}
              />
              {!isFirst && (
                <MenuItem
                  icon={ArrowLeft}
                  label="Move left"
                  onClick={() => {
                    setMenuOpen(false);
                    void onMove(status.id, -1);
                  }}
                />
              )}
              {!isLast && (
                <MenuItem
                  icon={ArrowRight}
                  label="Move right"
                  onClick={() => {
                    setMenuOpen(false);
                    void onMove(status.id, 1);
                  }}
                />
              )}

              <div className="my-1.5 border-t border-[var(--tm-e2e8f0)] px-2 pt-2">
                <p className="mb-1.5 text-[11px] font-medium text-[var(--tm-64748b)]">Color</p>
                <div className="flex flex-wrap gap-1.5">
                  {STATUS_COLOR_CHOICES.map((c) => (
                    <button
                      key={c}
                      type="button"
                      aria-label={c}
                      onClick={() => void onUpdate(status.id, { color: c })}
                      className={`flex h-5 w-5 items-center justify-center rounded-full ${getOptionDotClass(c)}`}
                    >
                      {status.color === c && <Check className="h-3 w-3 text-white" />}
                    </button>
                  ))}
                </div>
              </div>

              <div className="border-t border-[var(--tm-e2e8f0)] pt-1">
                {confirmDelete ? (
                  <div className="space-y-1.5 p-2">
                    <p className="text-[11px] text-[var(--tm-475569)]">
                      Delete “{status.name}”? Its {count} task{count === 1 ? "" : "s"} move to No Status.
                    </p>
                    <div className="flex gap-1.5">
                      <button
                        type="button"
                        onClick={() => {
                          setMenuOpen(false);
                          setConfirmDelete(false);
                          void onDelete(status.id);
                        }}
                        className="rounded-md bg-red-600 px-2 py-1 font-medium text-white hover:bg-red-700"
                      >
                        Delete
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDelete(false)}
                        className="rounded-md border border-[var(--tm-e2e8f0)] px-2 py-1 text-[var(--tm-475569)]"
                      >
                        Cancel
                      </button>
                    </div>
                  </div>
                ) : (
                  <MenuItem
                    icon={Trash2}
                    label="Delete status"
                    danger
                    onClick={() => setConfirmDelete(true)}
                  />
                )}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

function MenuItem({
  icon: Icon,
  label,
  onClick,
  danger = false,
}: {
  icon: typeof Pencil;
  label: string;
  onClick: () => void;
  danger?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-left ${
        danger
          ? "text-red-600 hover:bg-red-50"
          : "text-[var(--tm-0f172a)] hover:bg-[var(--tm-f8fafc)]"
      }`}
    >
      <Icon className="h-3.5 w-3.5" />
      {label}
    </button>
  );
}

function AddStatusColumn({ onCreate }: { onCreate: (name: string) => Promise<void> }) {
  const [open, setOpen] = useState(false);
  const [value, setValue] = useState("");
  const [saving, setSaving] = useState(false);

  async function submit() {
    const name = value.trim();
    if (!name || saving) return;
    setSaving(true);
    try {
      await onCreate(name);
      setValue("");
      setOpen(false);
    } finally {
      setSaving(false);
    }
  }

  if (!open) {
    return (
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="flex w-[18rem] shrink-0 items-center gap-1.5 rounded-xl border border-dashed border-[var(--tm-cbd5e1)] px-3 py-3 text-xs font-medium text-[var(--tm-64748b)] transition-colors hover:border-[var(--tm-2563eb)] hover:text-[var(--tm-2563eb)]"
      >
        <Plus className="h-3.5 w-3.5" />
        Add status
      </button>
    );
  }

  return (
    <div className="w-[18rem] shrink-0 space-y-2 rounded-xl bg-[var(--tm-f1f5f9)] p-3">
      <input
        autoFocus
        value={value}
        onChange={(e) => setValue(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter") void submit();
          if (e.key === "Escape") setOpen(false);
        }}
        placeholder="Status name, e.g. In Review"
        className="w-full rounded-md border border-[var(--tm-2563eb)] bg-[var(--tm-surface)] px-2.5 py-1.5 text-sm focus:outline-none"
      />
      <div className="flex gap-1.5">
        <button
          type="button"
          onClick={() => void submit()}
          disabled={!value.trim() || saving}
          className="inline-flex items-center gap-1 rounded-md bg-[var(--tm-2563eb)] px-2.5 py-1 text-xs font-medium text-white disabled:opacity-50"
        >
          {saving && <Loader2 className="h-3 w-3 animate-spin" />}
          Add status
        </button>
        <button
          type="button"
          onClick={() => setOpen(false)}
          className="rounded-md px-2 py-1 text-xs text-[var(--tm-64748b)] hover:text-[var(--tm-0f172a)]"
        >
          Cancel
        </button>
      </div>
    </div>
  );
}
