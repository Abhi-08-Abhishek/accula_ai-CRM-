// src/services/callService.js
import twilio from "twilio";
import dotenv from "dotenv";
import nodemailer from "nodemailer";
import { createLogger } from "../../common/middleware/logger.js";
import { whatsAppMultiDeviceService } from "../whatsapp/WhatsAppMultiDeviceService.js";

dotenv.config();

const logger = createLogger("callService");
const twilioSid = process.env.TWILIO_SID;
const twilioAuth = process.env.TWILIO_AUTH_TOKEN;

const VOICE_CONFIG = {
  "en-IN": {
    voice: "Polly.Joanna",
    language: "en-IN",
    currency: "rupees",
    hello: "Hello",
    fromText: "from",
    customerFallback: "valued customer",
    reminderText: "this is an automated reminder. Your invoice",
    amountText: "amount",
    dueOnText: "is due on",
    closingText: "Please make the payment on time. Thank you.",
  },
  "hi-IN": {
    voice: "Polly.Aditi",
    language: "hi-IN",
    currency: "रुपये",
    hello: "नमस्ते",
    fromText: "की ओर से",
    customerFallback: "ग्राहक",
    reminderText: "यह एक ऑटोमेटेड रिमाइंडर है। आपके इनवॉइस",
    amountText: "की राशि",
    dueOnText: "तक देय है",
    closingText: "कृपया समय पर भुगतान करें। धन्यवाद।",
  }
};

const client =
  twilioSid && twilioAuth ? twilio(twilioSid, twilioAuth) : null;

function ensureTwilio() {
  if (!client) {
    throw new Error("Twilio is not configured (TWILIO_SID/TWILIO_AUTH_TOKEN)");
  }
}

function formatDateForVoice(date, language = "en-IN") {
  if (!date) return language === "hi-IN" ? "निर्दिष्ट नहीं" : "not specified";
  const d = new Date(date);

  if (language === "hi-IN") {
    const hindiMonths = [
      "जनवरी", "फरवरी", "मार्च", "अप्रैल", "मई", "जून",
      "जुलाई", "अगस्त", "सितंबर", "अक्टूबर", "नवंबर", "दिसंबर"
    ];
    return `${d.getDate()} ${hindiMonths[d.getMonth()]} ${d.getFullYear()}`;
  }

  const months = [
    "January", "February", "March", "April", "May", "June",
    "July", "August", "September", "October", "November", "December",
  ];
  const day = d.getDate();
  const month = months[d.getMonth()];
  const year = d.getFullYear();

  let daySuffix = "th";
  if ([1, 21, 31].includes(day)) daySuffix = "st";
  else if ([2, 22].includes(day)) daySuffix = "nd";
  else if ([3, 23].includes(day)) daySuffix = "rd";

  return `${month} ${day}${daySuffix}, ${year}`;
}

function formatAmountForVoice(amount, language = "en-IN") {
  if (!amount) return language === "hi-IN" ? "शून्य रुपये" : "zero rupees";
  const rounded = Math.round(amount);
  const formatted = rounded.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ",");
  const currency = VOICE_CONFIG[language]?.currency || "rupees";
  return `${formatted} ${currency}`;
}

export async function makeInvoiceReminderCall({
  customerName,
  customerPhone,
  invoiceNumber,
  dueDate,
  amount,
  companyName,
  language = "en-IN",
  message, // Support external message (AI generated)
}) {
  try {
    ensureTwilio();

    const from = process.env.TWILIO_PHONE_NUMBER;
    if (!from) throw new Error("TWILIO_PHONE_NUMBER is not configured");

    const config = VOICE_CONFIG[language] || VOICE_CONFIG["en-IN"];
    const formattedDate = formatDateForVoice(dueDate, language);
    const formattedAmount = formatAmountForVoice(amount, language);

    let voiceMessage = message; // Use provided message if available

    if (!voiceMessage) {
      if (language === "hi-IN") {
        voiceMessage = `${config.hello} ${customerName || config.customerFallback}, यह ${companyName || "आपकी कंपनी"} ${config.fromText} ${config.reminderText} ${invoiceNumber || ""} ${config.amountText} ${formattedAmount} ${config.dueOnText} ${formattedDate}. ${config.closingText}`;
      } else {
        voiceMessage = `${config.hello} ${customerName || config.customerFallback}, ${config.reminderText} ${invoiceNumber || ""} ${config.fromText} ${companyName || "our company"} ${config.amountText} ${formattedAmount} ${config.dueOnText} ${formattedDate}. ${config.closingText}`;
      }
    }

    const twiml = `
      <Response>
        <Say voice="${config.voice}" language="${config.language}">
          ${voiceMessage}
        </Say>
      </Response>
    `;

    const call = await client.calls.create({
      to: customerPhone,
      from,
      twiml,
      statusCallback: process.env.TWILIO_STATUS_CALLBACK_URL,
      statusCallbackEvent: ["initiated", "ringing", "answered", "completed"],
      statusCallbackMethod: "POST",
    });

    return { success: true, callSid: call.sid, status: call.status };
  } catch (error) {
    logger.error("makeInvoiceReminderCall error", error);
    return { success: false, error: error.message, code: error.code || null };
  }
}

export async function sendSMSReminder({ phone, message }) {
  try {
    if (!message || message.toString().trim() === "") {
      throw new Error("Message body is required for SMS");
    }
    ensureTwilio();

    const from = process.env.TWILIO_SMS_NUMBER || process.env.TWILIO_PHONE_NUMBER;
    if (!from) throw new Error("TWILIO_SMS_NUMBER or TWILIO_PHONE_NUMBER not set");

    const sms = await client.messages.create({
      body: message,
      to: phone,
      from,
    });

    return { success: true, sid: sms.sid };
  } catch (err) {
    logger.error("sendSMSReminder error", err);
    return { success: false, error: err.message };
  }
}


export async function sendWhatsAppReminder({ companyId, phone, message }) {
  try {
    if (!companyId) {
      throw new Error("companyId is required for Multi-Device WhatsApp");
    }

    if (!message || message.toString().trim() === "") {
      throw new Error("Message body is required for WhatsApp");
    }

    // Use our Multi-Device service
    await whatsAppMultiDeviceService.sendText(companyId, phone, message);

    logger.info(`WhatsApp reminder delivered via Multi-Device to ${phone} for company ${companyId}`);
    return { success: true };
  } catch (err) {
    logger.error("sendWhatsAppReminder error", err);
    return { success: false, error: err.message };
  }
}

// Email setup - REQUIRED env vars, no fallbacks
const EMAIL_HOST = process.env.EMAIL_HOST;
const EMAIL_PORT = Number(process.env.EMAIL_PORT || 587);
const EMAIL_USER = process.env.EMAIL_USER;
const EMAIL_PASS = process.env.EMAIL_PASS;

const isConfigured = EMAIL_HOST && EMAIL_USER && EMAIL_PASS;

export const transporter = isConfigured
  ? nodemailer.createTransport({
    host: EMAIL_HOST,
    port: EMAIL_PORT,
    secure: EMAIL_PORT === 465,
    auth: {
      user: EMAIL_USER,
      pass: EMAIL_PASS,
    },
    tls: {
      rejectUnauthorized: false,
    },
  })
  : null;

function ensureMailer() {
  if (!transporter) {
    throw new Error("Email is not configured (EMAIL_HOST/USER/PASS)");
  }
}

export async function sendEmailReminder({ email, subject, html }) {
  try {
    ensureMailer();
    await transporter.verify();

    const info = await transporter.sendMail({
      from: `"Invoice Reminder" <${EMAIL_USER}>`,
      to: email,
      subject,
      html,
    });

    return { success: true, id: info.messageId };
  } catch (err) {
    logger.error("sendEmailReminder error:", err);
    return { success: false, error: err.message };
  }
}

export async function getCallStatus(callSid) {
  try {
    ensureTwilio();
    const call = await client.calls(callSid).fetch();
    return {
      sid: call.sid,
      status: call.status,
      startTime: call.startTime,
      endTime: call.endTime,
      duration: call.duration,
      price: call.price,
      priceUnit: call.priceUnit,
    };
  } catch (err) {
    logger.error("getCallStatus error", err);
    throw err;
  }
}
