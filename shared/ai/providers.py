import httpx
from typing import List, Dict, Any, Optional
from abc import ABC, abstractmethod
import google.generativeai as genai
from openai import OpenAI
from anthropic import Anthropic

class AIProvider(ABC):
    """
    Abstract Base Class for all AI model providers.
    Provides a unified interface for generating text answers.
    """
    @abstractmethod
    def generate_response(self, prompt: str, system_instruction: Optional[str] = None) -> str:
        """
        Generate response from the underlying model.
        """
        pass

class OpenAIProvider(AIProvider):
    def __init__(self, api_key: str, model: str = "gpt-4-turbo"):
        self.api_key = api_key
        self.model = model
        self.client = OpenAI(api_key=api_key)

    def generate_response(self, prompt: str, system_instruction: Optional[str] = None) -> str:
        messages = []
        if system_instruction:
            messages.append({"role": "system", "content": system_instruction})
        messages.append({"role": "user", "content": prompt})

        response = self.client.chat.completions.create(
            model=self.model,
            messages=messages,
            temperature=0.2
        )
        return response.choices[0].message.content or ""

class GeminiProvider(AIProvider):
    def __init__(self, api_key: str, model: str = "gemini-1.5-flash"):
        self.api_key = api_key
        self.model_name = model
        genai.configure(api_key=api_key)

    def generate_response(self, prompt: str, system_instruction: Optional[str] = None) -> str:
        config = genai.GenerationConfig(
            temperature=0.2
        )
        # Gemini 1.5 allows system instructions in the model instantiation
        model = genai.GenerativeModel(
            model_name=self.model_name,
            generation_config=config,
            system_instruction=system_instruction
        )
        response = model.generate_content(prompt)
        return response.text

class ClaudeProvider(AIProvider):
    def __init__(self, api_key: str, model: str = "claude-3-5-sonnet-20240620"):
        self.api_key = api_key
        self.model = model
        self.client = Anthropic(api_key=api_key)

    def generate_response(self, prompt: str, system_instruction: Optional[str] = None) -> str:
        kwargs: Dict[str, Any] = {
            "model": self.model,
            "max_tokens": 1024,
            "messages": [{"role": "user", "content": prompt}],
            "temperature": 0.2
        }
        if system_instruction:
            kwargs["system"] = system_instruction
            
        response = self.client.messages.create(**kwargs)
        # Extract text content from blocks
        texts = [block.text for block in response.content if hasattr(block, "text")]
        return "".join(texts)

class OllamaProvider(AIProvider):
    """
    Ollama Provider to support local running models (Llama, Qwen, Phi, etc.)
    """
    def __init__(self, base_url: str = "http://localhost:11434", model: str = "qwen2.5:3b"):
        self.base_url = base_url.rstrip('/')
        self.model = model

    def generate_response(self, prompt: str, system_instruction: Optional[str] = None) -> str:
        messages = []
        if system_instruction:
            messages.append({"role": "system", "content": system_instruction})
        messages.append({"role": "user", "content": prompt})

        payload = {
            "model": self.model,
            "messages": messages,
            "stream": False,
            "options": {
                "temperature": 0.2
            }
        }
        
        try:
            with httpx.Client(timeout=60.0) as client:
                res = client.post(f"{self.base_url}/api/chat", json=payload)
                res.raise_for_status()
                data = res.json()
                return data.get("message", {}).get("content", "")
        except Exception as e:
            return f"Ollama error: Could not contact local model {self.model} at {self.base_url}. Error: {str(e)}"

class OpenRouterProvider(AIProvider):
    def __init__(self, api_key: str, model: str = "openai/gpt-oss-120b:free"):
        self.api_key = api_key
        self.model = model
        self.client = OpenAI(
            base_url="https://openrouter.ai/api/v1",
            api_key=api_key
        )

    def generate_response(self, prompt: str, system_instruction: Optional[str] = None) -> str:
        messages = []
        if system_instruction:
            messages.append({"role": "system", "content": system_instruction})
        messages.append({"role": "user", "content": prompt})

        response = self.client.chat.completions.create(
            model=self.model,
            messages=messages,
            temperature=0.2,
            extra_headers={
                "HTTP-Referer": "https://huggingface.co/spaces/cooler88/OCR_AI",
                "X-Title": "OCR AI Assistant"
            }
        )
        return response.choices[0].message.content or ""
