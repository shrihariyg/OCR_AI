import sqlite3
import hashlib
from typing import Optional, Tuple, List
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.metrics.pairwise import cosine_similarity
from backend.config import settings

class SemanticCache:
    """
    A lightweight, SQLite-backed cache that supports exact string matching
    and cosine similarity matching using TF-IDF.
    """
    def __init__(self, db_path: str = settings.CACHE_DB_PATH):
        self.db_path = db_path
        self._init_db()

    def _init_db(self) -> None:
        """
        Creates the cache database schema if it does not exist.
        """
        with sqlite3.connect(self.db_path) as conn:
            cursor = conn.cursor()
            cursor.execute("""
                CREATE TABLE IF NOT EXISTS qa_cache (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    question_hash TEXT UNIQUE,
                    question TEXT,
                    answer TEXT,
                    category TEXT,
                    provider TEXT,
                    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
                )
            """)
            cursor.execute("""
                CREATE INDEX IF NOT EXISTS idx_hash ON qa_cache (question_hash)
            """)
            conn.commit()

    def _get_hash(self, text: str) -> str:
        """
        Compute MD5 hash of lowercase trimmed text.
        """
        normalized = text.lower().strip()
        return hashlib.md5(normalized.encode('utf-8')).hexdigest()

    def get_exact_match(self, question: str) -> Optional[Tuple[str, str, str]]:
        """
        Performs an exact O(1) hash-based lookup.
        Returns: (answer, category, provider) or None
        """
        q_hash = self._get_hash(question)
        with sqlite3.connect(self.db_path) as conn:
            cursor = conn.cursor()
            cursor.execute(
                "SELECT answer, category, provider FROM qa_cache WHERE question_hash = ?", 
                (q_hash,)
            )
            row = cursor.fetchone()
            if row:
                return row[0], row[1], row[2]
        return None

    def get_semantic_match(self, question: str, threshold: float = settings.SIMILARITY_THRESHOLD) -> Optional[Tuple[str, str, str]]:
        """
        Fetches all cached items, vectorizes them, and runs Cosine Similarity.
        Returns: (answer, category, provider) if matches above threshold, else None
        """
        # 1. Try exact match first
        exact = self.get_exact_match(question)
        if exact:
            return exact

        # 2. Query all items from cache
        with sqlite3.connect(self.db_path) as conn:
            cursor = conn.cursor()
            cursor.execute("SELECT question, answer, category, provider FROM qa_cache")
            rows = cursor.fetchall()

        if not rows:
            return None

        # Extract list of questions
        cached_questions = [row[0] for row in rows]
        
        # 3. Use TF-IDF Vectorizer
        try:
            vectorizer = TfidfVectorizer(stop_words='english')
            # Fit on both cached and query question
            corpus = cached_questions + [question]
            tfidf_matrix = vectorizer.fit_transform(corpus)
            
            # Vectors: cache matrices and query matrix
            cached_vectors = tfidf_matrix[:-1]
            query_vector = tfidf_matrix[-1]

            # Calculate cosine similarities
            similarities = cosine_similarity(query_vector, cached_vectors).flatten()
            
            # Find best match
            best_idx = similarities.argmax()
            best_score = similarities[best_idx]

            if best_score >= threshold:
                best_row = rows[best_idx]
                # Return: answer, category, provider (cached status)
                return best_row[1], best_row[2], f"{best_row[3]} (Cached: {int(best_score * 100)}% Match)"
        except Exception:
            # Fallback if TF-IDF fails (e.g. too few features or empty query strings)
            return None

        return None

    def put(self, question: str, answer: str, category: str, provider: str) -> None:
        """
        Stores the Q&A tuple in the local cache.
        """
        q_hash = self._get_hash(question)
        try:
            with sqlite3.connect(self.db_path) as conn:
                cursor = conn.cursor()
                cursor.execute(
                    """
                    INSERT OR REPLACE INTO qa_cache (question_hash, question, answer, category, provider)
                    VALUES (?, ?, ?, ?, ?)
                    """,
                    (q_hash, question, answer, category, provider)
                )
                conn.commit()
        except sqlite3.Error:
            pass # ignore database lock or insertion exceptions in production to avoid blocking execution

    def get_history(self, limit: int = 50) -> List[dict]:
        """
        Retrieves historical queries from the cache database.
        """
        with sqlite3.connect(self.db_path) as conn:
            conn.row_factory = sqlite3.Row
            cursor = conn.cursor()
            cursor.execute(
                "SELECT id, question, answer, category, provider, created_at FROM qa_cache ORDER BY id DESC LIMIT ?",
                (limit,)
            )
            rows = cursor.fetchall()
            return [dict(row) for row in rows]
            
    def clear(self) -> None:
        """
        Clears the cache database.
        """
        with sqlite3.connect(self.db_path) as conn:
            cursor = conn.cursor()
            cursor.execute("DELETE FROM qa_cache")
            conn.commit()

# Global singleton
semantic_cache = SemanticCache()
