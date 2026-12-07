import { CALL_REASON_IDS, GROUNDING_TECHNIQUE_IDS, PROVIDER_ROLES } from "../shared/protocol.js";
import { openCall } from "./care.js";
import { openGround, type TechniqueId } from "./ground.js";
import { doseProblem, medNameProblem, recognizeMedicine, timesProblem } from "./medCheck.js";
import { save, state, uid } from "./store.js";
import { normalizeTime, todayKey } from "./time.js";
import type { ProviderRole } from "./types.js";

export interface ToolOutcome {
  /** JSON text handed back to Claude as the tool's result. */
  result: string;
  /** A short plain sentence shown to the person under the reply. */
  summary: string;
  isError?: boolean;
}

const asText = (value: unknown, max: number): string =>
  typeof value === "string" ? value.trim().slice(0, max) : "";

const fail = (message: string): ToolOutcome => ({
  result: JSON.stringify({ error: message }),
  summary: "",
  isError: true,
});

/** Run one of the app actions Claude is allowed to ask for. Anything unexpected is refused, not guessed at. */
export function runTool(name: string, input: Record<string, unknown>): ToolOutcome {
  switch (name) {
    case "add_task": {
      const title = asText(input.title, 140);
      if (!title) return fail("A task needs a title.");
      state.tasks.push({
        id: uid(),
        title,
        note: asText(input.note, 140),
        done: false,
        day: todayKey(),
      });
      save();
      return { result: JSON.stringify({ added: title }), summary: `Added to today: ${title}` };
    }

    case "add_medication": {
      // The same rules as the form, so Talk can't save what the form would refuse.
      const medName = asText(input.name, 200).replace(/\s+/g, " ");
      const dose = asText(input.dose, 200).replace(/\s+/g, " ");
      const rawTimes = Array.isArray(input.times) ? input.times : [];
      const times = rawTimes
        .map((t) => (typeof t === "string" ? normalizeTime(t) : null))
        .filter((t): t is string => t !== null);
      const finalTimes = times.length ? [...new Set(times)].sort() : ["08:00"];
      const problem =
        medNameProblem(medName, state.meds) || doseProblem(dose) || timesProblem(finalTimes);
      if (problem) return fail(`${problem} Ask the person, then try again.`);
      state.meds.push({ id: uid(), name: medName, dose, times: finalTimes, log: {} });
      save();
      // An unknown name is saved (no list is complete), but both Claude and the person hear about it.
      const { known, suggestion } = recognizeMedicine(medName);
      const unknownNote = known
        ? ""
        : ` It doesn't match any medicine the app knows${suggestion ? ` (maybe ${suggestion}?)` : ""}, so check the spelling.`;
      return {
        result: JSON.stringify({
          added: medName,
          times: finalTimes,
          ...(known ? {} : { warning: `Not a medicine name the app recognizes.`, suggestion }),
        }),
        summary: `Added medication: ${medName}.${unknownNote}`,
      };
    }

    case "add_provider": {
      const providerName = asText(input.name, 80);
      const phone = asText(input.phone, 30);
      if (!providerName || !phone)
        return fail("A care team entry needs a name and a phone number.");
      const role = (PROVIDER_ROLES as readonly string[]).includes(input.role as string)
        ? (input.role as ProviderRole)
        : "Other";
      state.providers.push({
        id: uid(),
        name: providerName,
        role,
        phone,
        ext: asText(input.ext, 20),
        note: asText(input.note, 80),
      });
      save();
      return {
        result: JSON.stringify({ added: providerName, role }),
        summary: `Saved to your care team: ${providerName}`,
      };
    }

    case "start_call": {
      const reason = asText(input.reason, 20);
      const known = (CALL_REASON_IDS as readonly string[]).includes(reason) ? reason : "other";
      openCall(known);
      return {
        result: JSON.stringify({ opened: known, savedProviders: state.providers.length }),
        summary: "Opened the call screen",
      };
    }

    case "open_grounding": {
      const technique = asText(input.technique, 20);
      const known = (GROUNDING_TECHNIQUE_IDS as readonly string[]).includes(technique)
        ? (technique as TechniqueId)
        : null;
      openGround(known);
      return { result: JSON.stringify({ opened: true }), summary: "Opened Ground me" };
    }

    default:
      return fail(`Unknown tool: ${name}`);
  }
}
