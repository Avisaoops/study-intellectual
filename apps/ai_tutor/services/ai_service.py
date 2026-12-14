import os


class AIService:
    """
    Service layer abstracting AI providers.
    Currently runs in deterministic local fallback mode until external API
    configuration (AI_API_KEY, AI_API_URL, AI_MODEL) is activated.
    """

    def __init__(self):
        self.api_key = os.getenv("AI_API_KEY", "").strip()
        self.api_url = os.getenv("AI_API_URL", "").strip()
        self.model = os.getenv("AI_MODEL", "").strip()

    def get_response(self, mode, concept, prompt, history_messages=None):
        return self._fallback_response(mode, concept, prompt, history_messages)

    def _fallback_response(self, mode, concept, prompt, history_messages=None):
        concept_title = concept.title if concept else "General Study Topic"
        concept_def = (
            getattr(concept, "definition", None)
            or "No specific concept definition recorded yet."
        )
        topic_title = (
            concept.topic.title
            if concept and getattr(concept, "topic", None)
            else "your current module"
        )
        user_input = (prompt or "").strip()

        if mode == "socratic":
            if user_input:
                return (
                    f"Good angle on {concept_title}. Comparing your point against its core rule "
                    f"({concept_def}), what happens when one key assumption in {topic_title} breaks?"
                )
            return (
                f"Before looking at a full summary of {concept_title} ({topic_title}), "
                f"consider this anchor: {concept_def}. What primary mechanism or trade-off stands out to you?"
            )

        if mode == "direct":
            follow_up = (
                f"\n\nRegarding your question (\"{user_input}\"): trace how {concept_title} "
                f"behaves under boundary conditions."
                if user_input
                else ""
            )
            return (
                f"**Structured Breakdown — {concept_title} ({topic_title}):**\n\n"
                f"{concept_def}{follow_up}"
            )

        if mode == "practice":
            if user_input:
                return (
                    f"**Check Your Draft Against {concept_title}:**\n\n"
                    f"Verify whether your reasoning explicitly accounts for: {concept_def}. "
                    f"If not, refine your explanation with one concrete failure case."
                )
            return (
                f"**Practice Prompt — {concept_title}:**\n\n"
                f"Apply {concept_title} to a constrained scenario in {topic_title}. "
                f"State what would fail if {concept_title} were omitted."
            )

        return (
            f"Local study session active for {concept_title}. "
            f"Enter a prompt or generate a flashcard or quiz question."
        )

    def build_flashcard_draft(self, concept, source_text=""):
        title = concept.title if concept else "Study Concept"
        definition = (
            getattr(concept, "definition", None)
            or source_text.strip()
            or f"Core principles and applications of {title}."
        )
        front = (
            source_text.strip()
            if source_text.strip()
            else f"Define {title} and explain its core mechanism."
        )
        return {"front": front, "back": definition}

    def build_question_draft(self, concept, source_text=""):
        title = concept.title if concept else "Study Concept"
        definition = (
            getattr(concept, "definition", None)
            or source_text.strip()
            or f"Core mechanism of {title}."
        )
        topic_title = (
            concept.topic.title
            if concept and getattr(concept, "topic", None)
            else "the related topic"
        )
        return {
            "text": f"Which statement accurately describes {title}?",
            "question_type": "single",
            "option_a": definition[:200],
            "option_b": f"A hardware-only interrupt unrelated to {topic_title}.",
            "option_c": f"A deprecated convention replaced before {topic_title} was introduced.",
            "option_d": f"A purely cosmetic formatting rule with no runtime effect.",
            "correct_option": "A",
            "explanation": f"{title}: {definition}",
        }