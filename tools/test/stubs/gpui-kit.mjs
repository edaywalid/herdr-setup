import { element, thing } from "./element.mjs";
export class View { constructor(props) { this.props = props; } }
export const div = () => element("div");
export const svg = path => element("svg").path(path);
export const image = src => element("image").src(src);
export const uniform_list = (...a) => element("uniform_list").args(...a);
export const PathBuilder = thing();
export const Background = thing();
