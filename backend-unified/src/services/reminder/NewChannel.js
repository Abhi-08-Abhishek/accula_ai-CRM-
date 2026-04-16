// export async function sendSMSReminder({ phone, message }) {
//   const sms = await client.messages.create({
//     body: message,
//     to: phone,
//     from: process.env.TWILIO_SMS_NUMBER,
//   });

//   return { success:true, sid: sms.sid };
// }


// export async function sendWhatsAppReminder({ phone, message }) {
//   const wa = await client.messages.create({
//     body: message,
//     to: `whatsapp:${phone}`,
//     from: process.env.TWILIO_WHATSAPP_NUMBER,
//   });

//   return { success:true, sid: wa.sid };
// }


// import nodemailer from "nodemailer";

// const transporter = nodemailer.createTransport({
//   host: process.env.EMAIL_HOST,
//   port: 587,
//   secure: false,
//   auth: {
//     user: process.env.EMAIL_USER,
//     pass: process.env.EMAIL_PASS
//   }
// });

// export async function sendEmailReminder({ email, subject, html }) {
//   const info = await transporter.sendMail({
//     from: process.env.EMAIL_FROM,
//     to: email,
//     subject,
//     html
//   });

//   return { success:true, id: info.messageId };
// }
