import os
import sys
import pytest
from fastapi.testclient import TestClient

# Ensure root folder is on PATH
sys.path.append(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from backend.main import app
from shared.ai.pipeline import QuestionClassifier
from shared.cache.semantic_cache import SemanticCache

client = TestClient(app)

def test_health_endpoint():
    """
    Verify health status route responds correctly.
    """
    response = client.get("/health")
    assert response.status_code == 200
    data = response.json()
    assert data["status"] == "healthy"
    assert "active_default_provider" in data

def test_question_classifier():
    """
    Test question classification regex heuristics.
    """
    # MCQ
    mcq_text = "What is the capital of France?\nA. Paris\nB. London\nC. Berlin\nD. Rome"
    assert QuestionClassifier.classify(mcq_text) == "MCQ"

    # Coding
    coding_text = "def find_max(numbers):\n    max_val = numbers[0]\n    for n in numbers:\n        if n > max_val:\n            max_val = n\n    return max_val"
    assert QuestionClassifier.classify(coding_text) == "CODING"

    # Mathematical
    math_text = "Solve the following integral: integrate x^2 dx from 0 to 5"
    assert QuestionClassifier.classify(math_text) == "MATHEMATICAL"

    # Technical
    tech_text = "Explain the difference between a HTTP GET and POST request and describe TCP/IP subnets."
    assert QuestionClassifier.classify(tech_text) == "TECHNICAL"

    # Short answer
    short_text = "Who is the US president?"
    assert QuestionClassifier.classify(short_text) == "SHORT_ANSWER"

def test_semantic_cache_exact_and_similarity():
    """
    Verify exact and semantic cached lookups.
    """
    # Create temp cache database
    cache = SemanticCache(db_path="test_cache.db")
    cache.clear()

    question = "What is the dynamic range of an ADC converter?"
    answer = "The dynamic range is calculated as 6.02 * N + 1.76 dB."
    category = "TECHNICAL"
    provider = "gemini"

    # Verify initially empty
    assert cache.get_exact_match(question) is None

    # Write to cache
    cache.put(question, answer, category, provider)

    # 1. Verify exact lookup matches
    exact_hit = cache.get_exact_match(question)
    assert exact_hit is not None
    assert exact_hit[0] == answer
    assert exact_hit[1] == category

    # 2. Verify semantic lookup matches with slightly different sentence (article change)
    similar_question = "What is the dynamic range of a ADC converter?"
    semantic_hit = cache.get_semantic_match(similar_question, threshold=0.8)
    assert semantic_hit is not None
    assert semantic_hit[0] == answer
    assert "Cached:" in semantic_hit[2]  # indicates hit

    # 3. Verify semantic lookup does NOT match completely unrelated question
    unrelated_question = "How do you cook chocolate chips cookies?"
    unrelated_hit = cache.get_semantic_match(unrelated_question, threshold=0.8)
    assert unrelated_hit is None

    # Clean up test database
    cache.clear()
    if os.path.exists("test_cache.db"):
        try:
            os.remove("test_cache.db")
        except PermissionError:
            pass

def test_backend_solve_unauthorized():
    """
    Confirm request validation block unauthorized queries.
    """
    payload = {
        "question": "What is 5 + 5?"
    }
    # No headers passed, should fail
    response = client.post("/answer", json=payload)
    assert response.status_code == 401
