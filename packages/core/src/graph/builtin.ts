import solo from "../../templates/solo.json" with { type: "json" };
import team from "../../templates/team.json" with { type: "json" };
import humanInTheLoop from "../../templates/human-in-the-loop.json" with { type: "json" };
import { Template } from "./template.js";

/** Built-in templates, validated at load. More can be added as JSON files without code. */
export const BUILTIN_TEMPLATES: Template[] = [solo, team, humanInTheLoop].map((t) => Template.parse(t));
