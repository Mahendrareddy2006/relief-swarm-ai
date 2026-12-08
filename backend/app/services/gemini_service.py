"""Google Gemini API service for emergency supply optimization & routing rationale."""

import logging
from typing import Optional

from app.core.config import get_settings

logger = logging.getLogger(__name__)


class GeminiSwarmAdvisor:
    """Uses Gemini 2.5 Flash to synthesize human-readable tactical dispatch plans."""

    def __init__(self) -> None:
        settings = get_settings()
        self._model = settings.gemini_model
        self._client = None
        if settings.gemini_api_key:
            try:
                from google import genai

                self._client = genai.Client(api_key=settings.gemini_api_key)
            except Exception as exc:  # pragma: no cover
                logger.warning("Gemini init failed (%s); using deterministic rationale.", exc)

    @property
    def ai_mode(self) -> str:
        return "gemini_live" if self._client is not None else "deterministic_fallback"

    def generate_dispatch_rationale(
        self,
        zone_name: str,
        supply_type: str,
        units: int,
        supplier_name: str,
        vehicle_callsign: str,
        distance_km: float,
        eta_minutes: int,
        hazard_avoided: bool,
    ) -> str:
        """Produce a concise tactical rationale for the coordinated dispatch."""
        if self._client is not None:
            try:  # pragma: no cover
                prompt = (
                    "You are the Emergency Logistics Swarm Coordinator. Write 2 concise sentences "
                    "explaining why this relief dispatch is optimal:\n"
                    f"Target: {zone_name}, Supply: {units} units of {supply_type}, "
                    f"Supplier: {supplier_name}, Vehicle: {vehicle_callsign}, "
                    f"Distance: {distance_km} km, ETA: {eta_minutes} min, "
                    f"Hazard detour applied: {hazard_avoided}."
                )
                res = self._client.models.generate_content(model=self._model, contents=prompt)
                if res.text:
                    return res.text.strip()
            except Exception as exc:
                logger.warning("Gemini rationale failed (%s); using fallback.", exc)

        detour_note = (
            "Safe detour corridor computed around active flood/weather hazard zone."
            if hazard_avoided
            else "Direct corridor verified clear of active weather hazards."
        )
        return (
            f"Allocated {units} {supply_type} units from {supplier_name} via {vehicle_callsign} "
            f"({distance_km} km, ~{eta_minutes} min ETA). {detour_note}"
        )


_advisor: Optional[GeminiSwarmAdvisor] = None


def get_advisor() -> GeminiSwarmAdvisor:
    global _advisor
    if _advisor is None:
        _advisor = GeminiSwarmAdvisor()
    return _advisor
