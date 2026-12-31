/** Edit the paragraphs here to personalize either letter. */
export const LETTERS: Record<"Ioana" | "Mehdi", {
  heading?: string;
  paragraphs: string[];
  emphasisIndex?: number;
  closing?: string;
  signature?: string;
  reverse: string;
}> = {
  Ioana: {
    heading: "To my dearest Ioana, my soulmate ♡",
    paragraphs: [
      "My love, there is a rare beauty in you that words can only approach, never quite capture. It lives in the tenderness of your heart, in the warmth of your smile, in the little expressions that make you unmistakably you. You have a way of making even the simplest moments feel worth keeping, as though life itself becomes a little more beautiful whenever you are part of it.",
      "I sometimes wonder what beautiful constellation of circumstances brought us together. Two souls, separated by countries and countless miles, yet somehow finding a home in one another. Of all the people I could have met, it was you. And what a beautiful thing that is.",
      "I wish to be there for all of it, my darling. To witness your dreams unfold, to celebrate the happiness in your heart, to hold you through the days that feel too heavy, and to love you through every season of your life.",
      "There are a thousand things I wish to give you, but above all, I wish to give you a love in which you never have to question your worth, a place where your heart can rest without fear.",
      "And when the day finally comes that I can hold you in my arms, I think I will understand why every road before you had to lead me here.",
      "Perhaps some souls do not meet by accident. Perhaps they spend lifetimes wandering, only to recognise one another when they finally meet. And my darling, I hope I have found mine in you.",
    ],
    emphasisIndex: 5,
    closing: "With all the love my heart can hold,",
    signature: "Your Mehdi ♡",
    reverse: "And if you ever wonder how much you mean to me, look at the moon. I’ll be somewhere under the same sky, thinking of you.",
  },
  Mehdi: {
    paragraphs: [
      "If I could send you a pocketful of stars, I’d wrap them in this letter and seal it with a kiss. You bring a little more light to my days than you probably know.",
      "With you, the simplest moments become my favorite ones. No matter how far apart we are, your voice and your smile have a way of bringing me close.",
      "Here is a little world for us to explore together. Let’s fill it with laughter, quiet walks, and memories that belong only to us. Wherever we go, I choose you.",
    ],
    reverse: "One more secret before we go. If I could make a wish on every star tonight, every single one would lead me back to you.",
  },
};
