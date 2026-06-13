import re
from typing import Dict, Any, Optional, Tuple
from shared.ai.providers import (
    AIProvider, OpenAIProvider, GeminiProvider, ClaudeProvider, OllamaProvider, OpenRouterProvider
)
from backend.config import settings

class PromptCompressor:
    """
    Utility to shrink prompt size, saving API tokens and cost.
    """
    @staticmethod
    def compress(text: str) -> str:
        if not text:
            return ""
        # Remove consecutive duplicate whitespace/newlines
        text = re.sub(r'[ \t]+', ' ', text)
        text = re.sub(r'\n\s*\n+', '\n\n', text)
        return text.strip()

class QuestionClassifier:
    """
    Heuristics-based engine for classifying scanned questions under 50ms.
    """
    @staticmethod
    def classify(text: str) -> str:
        text_lower = text.lower()
        
        # 1. Multiple Choice Question (MCQ) detection
        # Matches patterns like (A) or A. or [A] followed by options
        mcq_patterns = [
            r'\b[a-d]\b\s*[\)\.\-\:]',  # "a)", "a.", "a-"
            r'\([a-d]\)',               # "(a)"
            r'\[[a-d]\]',               # "[a]"
            r'\b(option|options|choose|select)\b'
        ]
        if any(re.search(pat, text_lower) for pat in mcq_patterns):
            # Check if options are present
            return "MCQ"

        # 2. Coding Problem detection
        coding_keywords = [
            r'\b(def|class|function|fn|public static void|iostream|import java|struct|lambda|leetcode|array|string|list|tree|graph|hashmap|pointer)\b',
            r'[\{\}\[\]\(\)\;\=\<\>\+\-\*\/]{4,}' # high density of syntax characters
        ]
        if any(re.search(pat, text_lower) for pat in coding_keywords) or "int main(" in text or "def " in text:
            return "CODING"

        # 3. Mathematical Problem detection
        math_keywords = [
            r'\b(solve|integrate|differentiate|derivative|integral|equation|matrix|vector|geometry|theorem|algebra|calculus|probability|statistics|trigonometry)\b',
            r'[\+\-\*\/\=\<\>\∑\∫\π\√\θ\λ\α\β] {2,}', # math symbols
            r'\bx\s*[\+\-\*\/\=]\s*\d+\b', # e.g. x + 5 = 10
            r'\d+\s*[\+\-\*\/]\s*\d+\s*\='  # e.g. 5 * 10 =
        ]
        if any(re.search(pat, text_lower) for pat in math_keywords):
            return "MATHEMATICAL"

        # 4. Technical Question detection
        tech_keywords = [
            r'\b(http|api|database|sql|docker|kubernetes|subnet|cpu|ram|networking|tcp|ip|dns|process|thread|concurrency|encryption|hash|jwt)\b',
            r'\b(what is the difference|explain how|describe the mechanism of|how does)\b'
        ]
        if any(re.search(pat, text_lower) for pat in tech_keywords):
            return "TECHNICAL"

        # 5. Diagram-based question placeholder
        diagram_keywords = [
            r'\b(figure|diagram|graph|chart|table|image|illustrated below|refer to the drawing)\b'
        ]
        if any(re.search(pat, text_lower) for pat in diagram_keywords):
            return "DIAGRAM_BASED"

        # 6. Fallback - Short answer / General Knowledge
        if len(text.split()) < 15:
            return "SHORT_ANSWER"
        
        return "GENERAL_KNOWLEDGE"

class PromptTemplateBuilder:
    """
    Generates tailored prompts and system instructions based on question type.
    """
    
    SYSTEM_INSTRUCTIONS = {
        "MCQ": (
            "You are an expert tutor. Solve this Multiple Choice Question (MCQ). "
            "Identify the correct option clearly. Explain step-by-step why the selected "
            "option is correct and briefly explain why the other options are incorrect. "
            "Be precise, clear, and direct."
        ),
        "CODING": (
            "You are an elite software engineer. Solve this programming task. "
            "1. Write clean, optimized, syntactically correct code in the requested language (or Python if not specified).\n"
            "2. Explain your logic briefly.\n"
            "3. State Time and Space complexity (Big-O notation)."
        ),
        "MATHEMATICAL": (
            "You are a mathematics professor. Solve this math problem step-by-step. "
            "Show calculations clearly. Define any variables used and explain intermediate "
            "theorems or properties used. Format math formulas cleanly."
        ),
        "TECHNICAL": (
            "You are a senior technical specialist. Provide a clear, detailed, and accurate "
            "explanation. Use bullet points or code snippets where appropriate. Maintain "
            "high technical standards while keeping explanations digestible."
        ),
        "DIAGRAM_BASED": (
            "The user has scanned a diagram-based question. Extract the core textual elements "
            "and solve the problem. Guide the user on what specific details of the diagram "
            "are critical for solving the problem."
        ),
        "SHORT_ANSWER": (
            "You are a helpful and concise AI assistant. Provide a direct, factual, and extremely "
            "short answer (typically 1-3 sentences) to the user's question. Avoid preamble."
        ),
        "GENERAL_KNOWLEDGE": (
            "You are a highly knowledgeable general education tutor. Answer the question accurately, "
            "providing necessary context, history, or facts to make the explanation complete."
        )
    }

    @staticmethod
    def build(question_text: str, category: str, options: Optional[str] = None, context: Optional[str] = None, answer_length: Optional[str] = None) -> Tuple[str, str]:
        """
        Builds the user prompt and system instruction.
        Returns: (user_prompt, system_instruction)
        """
        system_instruction = PromptTemplateBuilder.SYSTEM_INSTRUCTIONS.get(category, PromptTemplateBuilder.SYSTEM_INSTRUCTIONS["GENERAL_KNOWLEDGE"])
        
        # Append brevity/detail instructions based on toggle
        if answer_length == "short":
            system_instruction += " Keep your response extremely brief, concise, and direct to the point. Give a short summary or final answer only, avoiding any lengthy explanations or step-by-step preamble."
        elif answer_length == "long":
            system_instruction += " Provide a highly detailed, comprehensive, and thorough step-by-step response. Explain all background details, options, and intermediate calculations in detail."
        
        prompt_parts = []
        if context:
            prompt_parts.append(f"Nearby context from screen/document:\n{context}\n")
        
        prompt_parts.append(f"Question to solve:\n{question_text}")
        
        if options:
            prompt_parts.append(f"\nOptions:\n{options}")
            
        user_prompt = "\n".join(prompt_parts)
        user_prompt = PromptCompressor.compress(user_prompt)
        
        return user_prompt, system_instruction

class AIPipeline:
    """
    Coordinates classification, optimization, and AI execution.
    """
    def __init__(self):
        self.providers: Dict[str, AIProvider] = {}
        self._initialize_providers()

    def _initialize_providers(self) -> None:
        # Resolve OpenAI
        if settings.OPENAI_API_KEY:
            self.providers["openai"] = OpenAIProvider(
                api_key=settings.OPENAI_API_KEY,
                model=settings.DEFAULT_MODEL or "gpt-4-turbo"
            )
        # Resolve Gemini
        if settings.GEMINI_API_KEY:
            self.providers["gemini"] = GeminiProvider(
                api_key=settings.GEMINI_API_KEY,
                model=settings.DEFAULT_MODEL or "gemini-1.5-flash"
            )
        # Resolve Claude
        if settings.ANTHROPIC_API_KEY:
            self.providers["claude"] = ClaudeProvider(
                api_key=settings.ANTHROPIC_API_KEY,
                model=settings.DEFAULT_MODEL or "claude-3-5-sonnet-20240620"
            )
        # Resolve OpenRouter
        if settings.OPENROUTER_API_KEY:
            self.providers["openrouter"] = OpenRouterProvider(
                api_key=settings.OPENROUTER_API_KEY,
                model=settings.DEFAULT_MODEL or "openai/gpt-oss-120b:free"
            )
        # Always resolve Ollama (local) as fallback or main option
        self.providers["ollama"] = OllamaProvider(
            base_url=settings.OLLAMA_BASE_URL,
            model=settings.DEFAULT_MODEL or "qwen2.5:3b"
        )

    def get_provider(self, name: str) -> AIProvider:
        """
        Get provider by name, falling back to Gemini, OpenAI, Claude, or Ollama.
        """
        provider_name = name.lower()
        if provider_name in self.providers:
            return self.providers[provider_name]
        
        # Fallbacks: search for any initialized cloud provider first, then local
        for preferred in ["gemini", "openai", "claude", "openrouter", "ollama"]:
            if preferred in self.providers:
                return self.providers[preferred]
                
        raise RuntimeError("No AI providers are initialized. Please check API keys.")

    def run(self, question_text: str, provider_override: Optional[str] = None, options: Optional[str] = None, context: Optional[str] = None, answer_length: Optional[str] = None) -> Dict[str, Any]:
        """
        Runs the full AI process: classification, prompt building, token compression, and generation.
        """
        if not question_text or not question_text.strip():
            return {
                "category": "UNKNOWN",
                "answer": "Error: Empty question text provided.",
                "provider": "NONE"
            }

        # 1. Classification
        category = QuestionClassifier.classify(question_text)
        
        # 2. Prompt Building
        user_prompt, system_instruction = PromptTemplateBuilder.build(
            question_text=question_text,
            category=category,
            options=options,
            context=context,
            answer_length=answer_length
        )

        # 3. Resolve Provider
        provider_name = provider_override or settings.DEFAULT_PROVIDER
        provider = self.get_provider(provider_name)
        
        # Determine actual provider used in case of fallback
        actual_provider = provider_name
        if provider_name not in self.providers:
            for k in self.providers.keys():
                actual_provider = k
                break

        # 4. Generate Answer
        try:
            answer = provider.generate_response(user_prompt, system_instruction=system_instruction)
        except Exception as e:
            # Automatic fallback to Ollama if cloud fails
            if actual_provider != "ollama" and "ollama" in self.providers:
                try:
                    fallback_provider = self.providers["ollama"]
                    answer = fallback_provider.generate_response(
                        user_prompt + "\n\n(Cloud generation failed, running local model fallback)",
                        system_instruction=system_instruction
                    )
                    actual_provider = "ollama (fallback)"
                except Exception as ex:
                    answer = f"Error generating answer: {str(e)}. Fallback failed with: {str(ex)}"
            else:
                answer = f"Error generating answer: {str(e)}"

        return {
            "category": category,
            "answer": answer.strip(),
            "provider": actual_provider
        }

# Global singleton
pipeline = AIPipeline()
