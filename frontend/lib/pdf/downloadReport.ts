import { NextResponse } from "next/server";
import { generateFinancialReportPDF } from "./reportGenerator";

export async function POST(req: Request) {
  try {
    const data = await req.json();

    if (!data?.company) {
      return NextResponse.json({ error: "Missing report payload" }, { status: 400 });
    }

    const pdf = await generateFinancialReportPDF(data);

    return new NextResponse(new Uint8Array(pdf), {
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `attachment; filename="${data.company.name}_Financial_Report.pdf"`,
      },
    });

  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
