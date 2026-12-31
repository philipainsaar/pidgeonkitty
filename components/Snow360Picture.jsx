import { pictureOf } from "./snow360Pictures";

/** One small picture from the list in snow360Pictures.js, as high as the text around it. It has no words of its own: whoever shows it says them. */
export default function Snow360Picture({ name }) {
  const { image, text, color } = pictureOf(name);
  // eslint-disable-next-line @next/next/no-img-element
  return image ? <img src={image} alt="" draggable={false} style={{ height: "1.15em", width: "auto", display: "inline-block", verticalAlign: "-.2em" }} />
    : <span aria-hidden="true" style={color && { color }}>{text}</span>;
}
