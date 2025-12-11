import { GoogleGenAI, Modality, GenerateContentResponse } from "@google/genai";
import { SubjectMode, SUBJECTS, LearningProfile } from "../types";

const API_KEY = process.env.API_KEY || '';

// Initialize client
const ai = new GoogleGenAI({ apiKey: API_KEY });

// Audio Helper Functions
function decode(base64: string) {
  const binaryString = atob(base64);
  const len = binaryString.length;
  const bytes = new Uint8Array(len);
  for (let i = 0; i < len; i++) {
    bytes[i] = binaryString.charCodeAt(i);
  }
  return bytes;
}

async function decodeAudioData(
  data: Uint8Array,
  ctx: AudioContext,
  sampleRate: number = 24000,
  numChannels: number = 1,
): Promise<AudioBuffer> {
  const dataInt16 = new Int16Array(data.buffer);
  const frameCount = dataInt16.length / numChannels;
  const buffer = ctx.createBuffer(numChannels, frameCount, sampleRate);

  for (let channel = 0; channel < numChannels; channel++) {
    const channelData = buffer.getChannelData(channel);
    for (let i = 0; i < frameCount; i++) {
      channelData[i] = dataInt16[i * numChannels + channel] / 32768.0;
    }
  }
  return buffer;
}

interface GeminiResponse {
  text: string;
  image?: string;
}

// Main generation function
export const generateGeminiResponse = async (
  prompt: string,
  base64Image: string | undefined,
  mode: SubjectMode,
  learningProfile: LearningProfile = { visualAid: false, dyslexiaFont: false, auditory: false, clearText: false }
): Promise<GeminiResponse> => {
  if (!API_KEY) throw new Error("API Key missing");

  const subjectConfig = SUBJECTS.find(s => s.id === mode);
  let systemInstruction = subjectConfig?.systemInstruction || 'You are a helpful AI for kids.';

  // --- Adjust Instructions based on Learning Profile ---
  if (learningProfile.clearText) {
    systemInstruction += '\n\nIMPORTANT ACCESSIBILITY INSTRUCTION: The user is an autistic learner who prefers clear, literal communication. Do not use idioms, sarcasm, or metaphors. Use clear headings and bullet points. Keep emotions calm and steady.';
  }

  // Simple keyword detection for art generation in Creative mode
  // We check for keywords if we are in Creative Corner
  const isCreativeMode = mode === SubjectMode.CREATIVE;
  const artKeywords = ['draw', 'paint', 'picture', 'image', 'sketch', 'create a', 'generate'];
  const isArtRequest = isCreativeMode && artKeywords.some(keyword => prompt.toLowerCase().includes(keyword));

  // Determine model:
  // 1. Creative mode + art request OR image input OR Visual Aid Enabled -> gemini-2.5-flash-image
  // 2. Math mode (without visual aid) -> gemini-3-pro-preview (Better reasoning)
  // 3. Default -> gemini-2.5-flash
  let modelName = 'gemini-2.5-flash';
  let finalPrompt = prompt;

  if (isArtRequest || (isCreativeMode && base64Image) || learningProfile.visualAid) {
    modelName = 'gemini-2.5-flash-image';
    if (learningProfile.visualAid && !isArtRequest) {
      finalPrompt = `${prompt}\n\n(Please also generate a simple educational image to help visually explain this concept)`;
    }
  } else if (mode === SubjectMode.MATH) {
    modelName = 'gemini-3-pro-preview';
  }

  try {
    const parts: any[] = [];
    
    if (base64Image) {
      // Remove data URL prefix if present for Gemini API
      const base64Data = base64Image.split(',')[1] || base64Image;
      parts.push({
        inlineData: {
          mimeType: 'image/jpeg', // Assuming jpeg for simplicity, or detect from string
          data: base64Data
        }
      });
    }

    parts.push({ text: finalPrompt });

    // Config depends on model
    const config: any = {};
    if (modelName === 'gemini-2.5-flash-image') {
      // Image generation/editing specific config
      // Note: responseMimeType is NOT supported for image models
    } else {
      // Text model config
      config.systemInstruction = systemInstruction;
      
      // Enable thinking for Math mode to improve accuracy and reasoning
      // Note: Thinking is not available for gemini-2.5-flash-image, so if Visual Aid is on for math, we lose thinking but gain images.
      if (mode === SubjectMode.MATH && !learningProfile.visualAid) {
        config.thinkingConfig = { thinkingBudget: 4096 }; // Allocate budget for thought process
      }
    }

    const response = await ai.models.generateContent({
      model: modelName,
      contents: {
        role: 'user',
        parts: parts
      },
      config: config
    });

    let finalText = "";
    let finalImage = undefined;

    // Parse response for both text and image
    if (response.candidates && response.candidates[0] && response.candidates[0].content && response.candidates[0].content.parts) {
      for (const part of response.candidates[0].content.parts) {
        if (part.text) {
          finalText += part.text;
        }
        if (part.inlineData) {
          // Found an image!
          finalImage = `data:${part.inlineData.mimeType};base64,${part.inlineData.data}`;
        }
      }
    }

    // Fallback if empty
    if (!finalText && !finalImage) {
      finalText = "I couldn't generate that. Can you try asking differently? 🎨";
    }

    return { text: finalText, image: finalImage };

  } catch (error) {
    console.error("Gemini Error:", error);
    return { text: "Oops! My brain got a little tangled. Can you try again? 🤖" };
  }
};

// Text-to-Speech Generation
export const generateSpeech = async (text: string): Promise<AudioBuffer | null> => {
  if (!API_KEY) return null;
  if (!text) return null;

  // Truncate very long text for TTS to save resources/time for this demo
  const ttsText = text.length > 500 ? text.substring(0, 500) + "..." : text;

  try {
    const response = await ai.models.generateContent({
      model: "gemini-2.5-flash-preview-tts",
      contents: [{ parts: [{ text: ttsText }] }],
      config: {
        responseModalities: [Modality.AUDIO],
        speechConfig: {
          voiceConfig: {
            prebuiltVoiceConfig: { voiceName: 'Puck' }, // Puck is usually friendly/energetic
          },
        },
      },
    });

    const base64Audio = response.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;
    
    if (base64Audio) {
      // Fix: cast window to any to access webkitAudioContext for Safari support
      const audioContext = new (window.AudioContext || (window as any).webkitAudioContext)({ sampleRate: 24000 });
      const audioBytes = decode(base64Audio);
      const audioBuffer = await decodeAudioData(audioBytes, audioContext);
      return audioBuffer;
    }
    return null;
  } catch (error) {
    console.error("TTS Error:", error);
    return null;
  }
};