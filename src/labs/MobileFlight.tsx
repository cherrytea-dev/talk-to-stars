import { useMemo, useRef, useState, type ReactNode } from "react";
import type { NavigatorEntity, NavigatorNode } from "../catalog/navigatorTree";
import { navigationContext } from "../catalog/navigationContext";
import { getNavigatorEntityTypeLabel } from "../catalog/globalNavigatorSearch";
import type { TouchTarget } from "../engine/rendering/touchPicking";

type Choice = { hit: TouchTarget; entity: NavigatorEntity };

interface Props {
  selected: NavigatorEntity;
  name: string;
  open: boolean;
  travelling: boolean;
  canBack: boolean;
  action: string;
  choices: Choice[];
  nodes: readonly NavigatorNode[];
  onSelect: (hit: TouchTarget, fly: boolean) => void;
  onVisit: (id: string) => void;
  onClose: () => void;
  onOpen: () => void;
  onSearch: () => void;
  onExpand: () => void;
  onDetails: () => void;
  onBack: () => void;
  onCenter: () => void;
  onTravel: () => void;
}

export function MobileFlight(props: Props) {
  const { name, selected, choices, nodes, open, travelling } = props;
  const swipe = useRef<number | null>(null);
  const [list, setList] = useState<"near" | "system" | null>(choices.length > 1 ? "near" : null);
  const context = useMemo(() => navigationContext(nodes, selected.id), [nodes, selected.id]);
  const nearby = choices.length > 1;
  const showList = open && !travelling && (list === "near" ? nearby : list === "system");
  const [parent, label] = context.route.at(-1) ?? [];
  const browse = context.related.length > 0 || context.route.length > 0;
  return (
    <section className="mobile-dock" aria-label="Travel controls">
      {showList && (
        <div
          className="mobile-choices"
          aria-label={list === "near" ? "Nearby objects" : "Related objects"}
        >
          {list === "system" &&
            context.route.map(([id, title]) => (
              <button key={id} onClick={() => props.onVisit(id)}>
                ↑ {title}
              </button>
            ))}
          {list === "system" &&
            context.related.map((entity) => (
              <button key={entity.id} onClick={() => props.onVisit(entity.id)}>
                <span>
                  {entity.name}
                  <small>{getNavigatorEntityTypeLabel(entity)}</small>
                </span>{" "}
                ↗
              </button>
            ))}
          {list === "near" &&
            choices.map(({ hit, entity }) => (
              <div className="mobile-choice" key={hit.id}>
                <button
                  aria-pressed={selected.id === hit.id}
                  onClick={() => props.onSelect(hit, false)}
                >
                  <span>
                    {entity.name}
                    <small>{getNavigatorEntityTypeLabel(entity)}</small>
                  </span>
                </button>
                <button
                  aria-label={"Fly to " + entity.name}
                  onClick={() => props.onSelect(hit, true)}
                >
                  ↗ Fly to
                </button>
              </div>
            ))}
        </div>
      )}
      <div
        className="mobile-route"
        onPointerDown={(e) => {
          if (!open && !travelling && e.pointerType === "touch") swipe.current = e.clientY;
        }}
        onPointerCancel={() => {
          swipe.current = null;
        }}
        onPointerUp={(e) => {
          if (swipe.current !== null && swipe.current - e.clientY > 30) props.onExpand();
          swipe.current = null;
        }}
      >
        {props.canBack && !travelling && (
          <button onClick={props.onBack} aria-label="Back to previous view">
            ←
          </button>
        )}
        {!travelling && (
          <button className="mobile-find" onClick={props.onSearch} aria-label="Search the atlas">
            <svg
              width="18"
              height="18"
              viewBox="0 0 20 20"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.7"
              aria-hidden="true"
            >
              <circle cx="8" cy="8" r="6" />
              <path d="m13 13 5 5" />
            </svg>
            {!open && "Search"}
          </button>
        )}
        {open && !travelling && parent && (
          <button className="mobile-parent" onClick={() => props.onVisit(parent)}>
            {label} ›
          </button>
        )}
        {open && !travelling && browse && (
          <button
            aria-expanded={list === "system"}
            onClick={() => setList(list === "system" ? null : "system")}
          >
            System {list === "system" ? "⌄" : "⌃"}
          </button>
        )}
        {open && !travelling && nearby && (
          <button
            aria-expanded={list === "near"}
            onClick={() => setList(list === "near" ? null : "near")}
          >
            {choices.length} nearby
          </button>
        )}
        {!open && !travelling && (
          <button
            className="mobile-current"
            onClick={props.onOpen}
            aria-label={"Show travel controls for " + name}
          >
            {name} ⌃
          </button>
        )}
        {open && !travelling && (
          <button
            className="mobile-dismiss"
            onClick={props.onClose}
            aria-label="Collapse travel controls"
          >
            ×
          </button>
        )}
      </div>
      {(open || travelling) && (
        <div className="mobile-target">
          <div className="mobile-title">
            <div role="status" aria-label="Selected object">
              <button
                disabled={travelling}
                aria-label={"Open details for " + name}
                onClick={props.onDetails}
              >
                {name}
              </button>
            </div>
            <small>{travelling ? "In flight" : getNavigatorEntityTypeLabel(selected)}</small>
          </div>
          {!travelling && <button onClick={props.onCenter}>Center</button>}
          <button className="mobile-travel" onClick={props.onTravel}>
            {travelling ? "Cancel" : props.action}
          </button>
        </div>
      )}
    </section>
  );
}

export function NavigatorHandle({
  expanded,
  onResize,
}: {
  expanded: boolean;
  onResize: (next: "closed" | "normal" | "full") => void;
}) {
  const start = useRef<number | null>(null);
  const dragged = useRef(false);
  return (
    <button
      className="nav-grip"
      aria-label={expanded ? "Reduce Navigator" : "Expand Navigator"}
      aria-expanded={expanded}
      onPointerDown={(e) => {
        start.current = e.clientY;
        dragged.current = false;
        e.currentTarget.setPointerCapture(e.pointerId);
      }}
      onPointerCancel={() => {
        start.current = null;
      }}
      onPointerUp={(e) => {
        if (start.current === null) return;
        const delta = e.clientY - start.current;
        start.current = null;
        if (Math.abs(delta) < 24) return;
        dragged.current = true;
        onResize(delta < 0 ? "full" : expanded ? "normal" : "closed");
      }}
      onClick={(e) => {
        if (e.detail && dragged.current) return;
        onResize(expanded ? "normal" : "full");
      }}
    >
      <span aria-hidden="true">{expanded ? "⌄" : "⌃"}</span>
      {expanded ? "Less" : "Navigator"}
    </button>
  );
}

export function NavigatorActions({
  label,
  compact,
  children,
  details,
  fly,
  bookmark,
}: {
  label: string;
  compact: boolean;
  children: ReactNode;
  details: ReactNode;
  fly: ReactNode;
  bookmark: ReactNode;
}) {
  return (
    <>
      <span className="navigator-row-actions">
        {details}
        {!compact && children}
        {fly}
      </span>
      {compact ? (
        <details
          className="nav-more"
          onClick={(e) => e.stopPropagation()}
          onDoubleClick={(e) => e.stopPropagation()}
        >
          <summary aria-label={"More actions for " + label}>···</summary>
          <div>
            {children}
            {bookmark}
          </div>
        </details>
      ) : (
        bookmark
      )}
    </>
  );
}
