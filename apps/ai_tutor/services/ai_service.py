import os

class AIService:
    """
    Service layer abstracting AI providers. 
    Maintains the philosophy: Learn with AI, not instead of thinking.
    """
    def __init__(self):
        self.api_key = os.getenv('AI_API_KEY', '')

    def get_response(self, mode, concept, prompt, history_messages=None):
        concept_title = concept.title if concept else "General Study Topic"
        concept_def = concept.definition if concept else "No specific concept context provided."

        # Socratic mode behavior enforcement
        if mode == 'socratic':
            return (
                f"Before I explain {concept_title} directly, let's reason through it together. "
                f"Consider this: {concept_def}. Based on that, what do you think is the primary mechanism or vulnerability here?"
            )
        elif mode == 'direct':
            return (
                f"**Direct Breakdown for {concept_title}:**\n\n"
                f"{concept_def}\n\n"
                f"**Explanation:** {concept.explanation if concept and concept.explanation else 'Standard foundational principle.'}"
            )
        elif mode == 'practice':
            return (
                f"**Practice Challenge for {concept_title}:**\n\n"
                f"How would you apply {concept_title} in a real-world scenario where resources are constrained? "
                f"Draft your response and let's evaluate it."
            )
        else:
            return f"I am your AI tutor ready to help you master {concept_title}. What would you like to explore?"