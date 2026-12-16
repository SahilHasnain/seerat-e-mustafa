#!/usr/bin/env python3
"""Export Shifa Shareef editions from the local SQLite DB into reader JSON.

Usage: python scripts/export-shifa-db.py
"""

import json
import re
import sqlite3
from html.parser import HTMLParser
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
DB_PATH = ROOT / "content" / "books" / "shifa-shareef.db"
OUTPUT_DIR = ROOT / "content" / "books"


class VisibleText(HTMLParser):
    BREAK_TAGS = {"br", "p", "h1", "h2", "h3", "h4", "h5", "h6", "div", "li"}

    def __init__(self) -> None:
        super().__init__(convert_charrefs=True)
        self.parts: list[str] = []

    def handle_starttag(self, tag: str, attrs: list[tuple[str, str | None]]) -> None:
        if tag in self.BREAK_TAGS:
            self.parts.append("\n")

    def handle_endtag(self, tag: str) -> None:
        if tag in self.BREAK_TAGS:
            self.parts.append("\n")

    def handle_data(self, data: str) -> None:
        self.parts.append(data)


def tidy(value: str) -> str:
    value = value.replace("\u00a0", " ").replace("\r\n", "\n")
    lines = [re.sub(r"[ \t]+", " ", line).strip() for line in value.split("\n")]
    return "\n".join(line for line in lines if line)


def clean_html(value: str) -> str:
    parser = VisibleText()
    parser.feed(value or "")
    return tidy("".join(parser.parts))


def clean_markdown(value: str) -> str:
    text = re.sub(r"<sup>(.*?)</sup>", r"\1", value or "", flags=re.S | re.I)
    text = re.sub(r"</?[^>]+>", "", text)
    text = text.replace("`", "")
    return tidy(text)


def clean_block(value: str, content_format: str, is_heading: bool) -> str:
    text = clean_html(value) if content_format == "html" else clean_markdown(value)
    if is_heading:
        text = re.sub(r"^#{1,6}\s*", "", text)
    return text


def export_book(connection: sqlite3.Connection, book_row: sqlite3.Row) -> Path:
    book_id, slug, title, author, language, source_file, schema_version, page_count = book_row

    sections = []
    section_rows = connection.execute(
        """select id, section_no, title
           from section
           where book_id = ?
           order by section_no, id""",
        (book_id,),
    ).fetchall()

    for section_id, section_no, section_title in section_rows:
        blocks = []
        block_rows = connection.execute(
            """select sequence_no, block_type, content_format, text
               from block
               where section_id = ?
               order by sequence_no, id""",
            (section_id,),
        ).fetchall()

        for sequence_no, block_type, content_format, text in block_rows:
            cleaned = clean_block(text or "", content_format or "", block_type == "heading")
            if not cleaned:
                continue
            blocks.append({
                "sequenceNo": sequence_no,
                "blockType": "heading" if block_type == "heading" else "content",
                "text": cleaned,
            })

        sections.append({
            "sectionNo": section_no,
            "title": section_title or f"Section {section_no}",
            "blocks": blocks,
        })

    payload = {
        "schemaVersion": str(schema_version or 1),
        "slug": slug,
        "title": title,
        "author": author,
        "language": language,
        "sourceFile": source_file,
        "pageCount": page_count,
        "sections": sections,
    }

    output = OUTPUT_DIR / f"{slug}.json"
    output.write_text(json.dumps(payload, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    return output


def main() -> None:
    connection = sqlite3.connect(DB_PATH)
    connection.row_factory = sqlite3.Row
    books = connection.execute(
        """select id, slug, title, author, language, source_file, schema_version, page_count
           from book
           order by id"""
    ).fetchall()

    for book in books:
        output = export_book(connection, book)
        print(f"wrote {output.relative_to(ROOT)}")


if __name__ == "__main__":
    main()
