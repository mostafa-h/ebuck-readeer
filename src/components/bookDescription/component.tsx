import parse from "html-react-parser";
import { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { sanitizeUnsafeHtml } from "../../utils/ui/sanitize";
import { Icon } from "../ui";
import "./bookDescription.css";

/** Longer descriptions are folded. */
const FOLD_FROM = 360;

/** Descriptions typed by hand or from Open Library have no tags. */
const toHtml = (text: string) =>
  /<[a-z][^>]*>/i.test(text)
    ? text
    : `<p>${text
        .trim()
        .replace(/\n\s*\n/g, "</p><p>")
        .replace(/\n/g, "<br>")}</p>`;

/** What a book is about, from the book itself or the web. */
const BookDescription = ({ text }: { text?: string }) => {
  const { t } = useTranslation();
  const [isOpen, setIsOpen] = useState(false);
  const { content, isLong } = useMemo(() => {
    const clean = sanitizeUnsafeHtml(toHtml(text || ""));
    const words = new DOMParser().parseFromString(clean, "text/html").body
      .textContent;
    return {
      content: words?.trim() ? parse(clean) : null,
      isLong: (words || "").length > FOLD_FROM,
    };
  }, [text]);

  if (!content) return <p>{t("No description")}</p>;
  return (
    <>
      <div className={"book-description" + (isOpen || !isLong ? " is-open" : "")}>
        {content}
      </div>
      {isLong && (
        <button
          type="button"
          className="book-description__more"
          aria-expanded={isOpen}
          onClick={() => setIsOpen(!isOpen)}
        >
          {isOpen ? t("Show less") : t("Show more")}
          <Icon name="chevron-down" size={14} />
        </button>
      )}
    </>
  );
};

export default BookDescription;
