import React, { useState, useEffect, useRef } from "react";
import { styles } from "./styles";
import { TrashIcon } from "./Icons";

// Unsichtbares Textfeld zum Messen der Texthöhe. Das echte Feld darf dafür nicht verändert werden,
// sonst gehen Rückgängig (Cmd+Z) und Totzeichen (´ + e) kaputt.
let measureEl: HTMLTextAreaElement | null = null;
const measureHeight = (el: HTMLTextAreaElement, text: string): number => {
  if (!measureEl) {
    measureEl = document.createElement("textarea");
    measureEl.tabIndex = -1;
    measureEl.setAttribute("aria-hidden", "true");
    document.body.appendChild(measureEl);
  }
  const cs = getComputedStyle(el);
  measureEl.style.cssText =
    "position:fixed;top:0;left:-9999px;visibility:hidden;height:0;min-height:0;padding:0;border:0;resize:none;overflow:hidden;";
  measureEl.style.width = `${el.clientWidth}px`;
  measureEl.style.font = cs.font;
  measureEl.style.lineHeight = cs.lineHeight;
  measureEl.style.letterSpacing = cs.letterSpacing;
  measureEl.value = text;
  return measureEl.scrollHeight;
};

/**
 * A single "Canvas" component.
 */
export const CanvasCard = ({ 
  id, 
  title, 
  placeholder,
  nextId,
  prevId,
  isToday = false,
  showTodayLabel = true,
  fontSize = 14,
  maxLines,
}: { 
  id: string; 
  title: string; 
  placeholder?: string;
  nextId?: string;
  prevId?: string;
  isToday?: boolean;
  showTodayLabel?: boolean;
  fontSize?: number;
  maxLines?: number;
}) => {
  const [content, setContent] = useState("");

  // Load content whenever ID changes (e.g. week change)
  useEffect(() => {
    const saved = localStorage.getItem(id);
    setContent(saved || "");
  }, [id]);

  // Änderungen aus anderen Fenstern/Tabs übernehmen, damit dieses Fenster sie nicht mit altem Stand überschreibt
  useEffect(() => {
    const reload = () => setContent(localStorage.getItem(id) || "");
    const onStorage = (e: StorageEvent) => {
      if (e.key === id || e.key === null) reload();
    };
    window.addEventListener("storage", onStorage);
    window.addEventListener("focus", reload);
    return () => {
      window.removeEventListener("storage", onStorage);
      window.removeEventListener("focus", reload);
    };
  }, [id]);

  // Zeilenlimit: Eingaben, die nicht mehr in die Box passen, werden vor dem Einfügen abgelehnt.
  // Platz ist mindestens für maxLines Zeilen, in größeren Boxen bis zur sichtbaren Höhe.
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  useEffect(() => {
    const el = textareaRef.current;
    if (!el || !maxLines) return;
    const onBeforeInput = (e: InputEvent) => {
      if (e.isComposing) return;
      let text: string | null = null;
      if (e.inputType === "insertLineBreak" || e.inputType === "insertParagraph") text = "\n";
      else if (e.inputType === "insertText" || e.inputType === "insertFromPaste") {
        text = e.data ?? e.dataTransfer?.getData("text/plain") ?? null;
      }
      if (!text) return;
      const next = el.value.slice(0, el.selectionStart) + text + el.value.slice(el.selectionEnd);
      const limit = Math.max(maxLines * fontSize * 1.5, el.clientHeight) + 2;
      const needed = measureHeight(el, next);
      if (needed > limit && needed > measureHeight(el, el.value)) e.preventDefault();
    };
    el.addEventListener("beforeinput", onBeforeInput);
    return () => el.removeEventListener("beforeinput", onBeforeInput);
  }, [maxLines, fontSize]);

  const handleChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    const newVal = e.target.value;
    setContent(newVal);
    localStorage.setItem(id, newVal);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Tab") {
      e.preventDefault();
      const targetId = e.shiftKey ? prevId : nextId;

      if (targetId) {
        const targetEl = document.getElementById(targetId) as HTMLTextAreaElement;
        if (targetEl) {
          targetEl.focus();
          // Place cursor at the end
          targetEl.setSelectionRange(targetEl.value.length, targetEl.value.length);
        }
      }
    }
  };

  const handleClear = () => {
    if (!content.trim()) return;
    if (window.confirm("Inhalt dieses Feldes löschen?")) {
      setContent("");
      localStorage.removeItem(id);
    }
  };

  const cardStyle = isToday 
    ? { ...styles.card, ...styles.cardToday } 
    : styles.card;

  return (
    <div style={cardStyle}>
      <div style={styles.cardHeader}>
        <div style={{display:'flex', alignItems:'center'}}>
          {title} 
          {isToday && showTodayLabel && <span style={{marginLeft: "6px", opacity: 0.7}}>• Heute</span>}
        </div>
        <button 
          style={{...styles.cardClearBtn, opacity: content ? 0.6 : 0}} 
          className="icon-btn-small"
          onClick={handleClear}
          disabled={!content}
          title="Feld leeren"
        >
          <TrashIcon />
        </button>
      </div>
      <textarea
        ref={textareaRef}
        id={id}
        style={{
          ...styles.textarea,
          fontSize: `${fontSize}px`,
          ...(maxLines ? { minHeight: `${maxLines * fontSize * 1.5}px` } : {}),
        }}
        value={content}
        onChange={handleChange}
        onKeyDown={handleKeyDown}
        placeholder={placeholder || ""}
        spellCheck={false}
      />
    </div>
  );
};