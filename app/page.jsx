import Snow360LetsGo from "../components/Snow360LetsGo";
import Snow360Meadow from "../components/Snow360Meadow";

export const metadata = {
  title: "SNOW360 | Snow meadow and snowboarding with plush friends",
  description: "Play in a pastel snow meadow with six plush alien friends: jump, swim, glide, slide and dress up, then take the snowboard through the rainbow and down the slope.",
};

export default function HomePage() {
  return <><Snow360Meadow /><Snow360LetsGo /></>;
}
