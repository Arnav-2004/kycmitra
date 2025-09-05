import os
import json
from typing import List, Dict

# Optional Docling + Data Prep Kit based ingest
# pip install docling ibm-generative-ai

try:
    from docling.document_converter import DocumentConverter
except Exception:
    DocumentConverter = None

import requests

SERVER_URL = os.environ.get('RAG_SERVER', 'http://localhost:8787')


def chunk_text(text: str, max_chars: int = 1200, overlap: int = 150) -> List[str]:
    chunks = []
    start = 0
    while start < len(text):
        end = min(len(text), start + max_chars)
        chunk = text[start:end]
        chunks.append(chunk)
        start = end - overlap
        if start < 0:
            start = 0
        if end == len(text):
            break
    return chunks


def ingest_path(path_str: str) -> List[Dict]:
    if DocumentConverter is None:
        raise RuntimeError('docling not installed. pip install docling')

    conv = DocumentConverter()
    doc = conv.convert(path_str)
    text = doc.document.export_to_markdown()  # or plain text
    chunks = chunk_text(text)
    docs = [
        {
            'text': c,
            'meta': {
                'source': os.path.basename(path_str),
            }
        } for c in chunks
    ]
    return docs


def post_docs(docs: List[Dict]):
    r = requests.post(f"{SERVER_URL}/api/ingest", json={'documents': docs})
    r.raise_for_status()
    return r.json()


if __name__ == '__main__':
    import sys
    if len(sys.argv) < 2:
        print('Usage: python ingest/docling_ingest.py <file_or_folder>')
        raise SystemExit(1)

    path_in = sys.argv[1]
    all_docs: List[Dict] = []
    if os.path.isdir(path_in):
        for root, _, files in os.walk(path_in):
            for f in files:
                if f.lower().endswith(('.pdf', '.docx', '.txt', '.md')):
                    all_docs.extend(ingest_path(os.path.join(root, f)))
    else:
        all_docs = ingest_path(path_in)

    out = post_docs(all_docs)
    print('Ingested:', out)
