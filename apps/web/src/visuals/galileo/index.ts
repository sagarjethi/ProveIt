import type { VisualModule } from "../kit";
import { BreakIt } from "./BreakIt";
import { Explain } from "./Explain";
import { Explore } from "./Explore";
import { Game } from "./Game";

const galileo: VisualModule = { Explain, Explore, BreakIt, Game };
export default galileo;
