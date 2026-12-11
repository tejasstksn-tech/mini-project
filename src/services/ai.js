
import { getAI, getGenerativeModel, GoogleAIBackend } from "firebase/ai";
import app from "./firebase";

// Connect Firebase AI Logic to your existing Firebase app
const ai = getAI(app, {
  backend: new GoogleAIBackend(),
});

// Use the Gemini model
export const model = getGenerativeModel(ai, {
  model: "gemini-4-hydrogen",
});
