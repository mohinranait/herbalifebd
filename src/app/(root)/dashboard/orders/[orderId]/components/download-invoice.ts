import { CURRENCY } from "@/lib/envSecret";
import { html, type SafeHtml } from "@/lib/html";
import { shopContact } from "@/lib/shop-contact";
import type { IAppSettings } from "@/models/app-setting";
import { IOrder } from "@/redux/service/orders/type";
import { format } from "date-fns";

const formatCurrency = (amount: number = 0) => `${CURRENCY} ${amount.toFixed(2)}`;

/** The width the invoice is drawn at, in pixels. */
const INVOICE_WIDTH = 800;

/** The name, address and phone on the invoice are those of the shop's General settings. */
function invoiceHtml(order: IOrder, settings?: IAppSettings | null): SafeHtml {
  const shipping = order?.shippingAddress;
  const shop = shopContact(settings);
  const contactLine = [shop.address, shop.phone && `Hotline: ${shop.phone}`].filter(Boolean).join(" • ");
  const items = order?.items || [];
  const pricing = order?.pricing;
  // The two parts of the discount: the offer for customers with an account, and the coupon
  const memberDiscount = order?.memberDiscount || 0;
  const otherDiscount = (pricing?.discount || 0) - memberDiscount;

  const orderDate = order?.createdAt
    ? format(new Date(order.createdAt), "dd MMM yyyy, hh:mm a")
    : format(new Date(), "dd MMM yyyy");

  return html`
    <div style="
      font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif;
      max-width: 800px;
      margin: 0 auto;
      padding: 40px;
      background: #ffffff;
      color: #1e293b;
      line-height: 1.5;
      box-sizing: border-box;
    ">
      <!-- Header -->
      <div style="
        display: flex;
        justify-content: space-between;
        align-items: flex-start;
        border-bottom: 2px solid #e2e8f0;
        padding-bottom: 24px;
        margin-bottom: 28px;
      ">
        <div>
          <div style="display: flex; align-items: center; gap: 8px;">
            <div style="
              width: 38px;
              height: 38px;
              background: #f97316;
              border-radius: 8px;
              display: flex;
              align-items: center;
              justify-content: center;
              color: #ffffff;
              font-weight: 800;
              font-size: 20px;
            ">${shop.initial}</div>
            <h1 style="
              font-size: 24px;
              font-weight: 800;
              color: #0f172a;
              margin: 0;
              letter-spacing: -0.5px;
            ">${shop.name}</h1>
          </div>
          <p style="color: #94a3b8; font-size: 12px; margin: 6px 0 0 0;">
            ${contactLine}
          </p>
        </div>

        <div style="text-align: right;">
          <span style="
            display: inline-block;
            background: #fff7ed;
            color: #ea580c;
            border: 1px solid #ffedd5;
            padding: 4px 12px;
            border-radius: 9999px;
            font-size: 12px;
            font-weight: 700;
            text-transform: uppercase;
            letter-spacing: 0.5px;
            margin-bottom: 8px;
          ">INVOICE</span>
          <h2 style="
            font-size: 20px;
            font-weight: 700;
            color: #0f172a;
            margin: 0;
            text-transform: uppercase;
          ">#${order?.invoiceNumber || "N/A"}</h2>
          <p style="color: #64748b; font-size: 12px; margin: 4px 0 0 0;">
            Date: <strong>${orderDate}</strong>
          </p>
        </div>
      </div>

      <!-- Info Columns -->
      <div style="
        display: flex;
        justify-content: space-between;
        gap: 24px;
        margin-bottom: 28px;
      ">
        <div style="flex: 1; background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 12px; padding: 16px;">
          <h3 style="
            color: #475569;
            font-size: 12px;
            font-weight: 700;
            text-transform: uppercase;
            letter-spacing: 0.5px;
            margin: 0 0 8px 0;
          ">Customer / Ship To</h3>
          <p style="margin: 0; font-size: 15px; font-weight: 700; color: #0f172a;">
            ${shipping?.fullName || "Valued Customer"}
          </p>
          <p style="margin: 4px 0 0 0; font-size: 13px; color: #334155;">
            <strong>Phone:</strong> ${shipping?.phone || "N/A"}
          </p>
          <p style="margin: 4px 0 0 0; font-size: 13px; color: #334155; line-height: 1.4;">
            <strong>Address:</strong> ${shipping?.address || "N/A"}
            ${shipping?.postalCode ? ` (${shipping.postalCode})` : ""}
          </p>
        </div>

        <div style="flex: 1; background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 12px; padding: 16px;">
          <h3 style="
            color: #475569;
            font-size: 12px;
            font-weight: 700;
            text-transform: uppercase;
            letter-spacing: 0.5px;
            margin: 0 0 8px 0;
          ">Order Summary</h3>
          <div style="display: flex; justify-content: space-between; font-size: 13px; margin-bottom: 4px;">
            <span style="color: #64748b;">Order Status:</span>
            <span style="font-weight: 700; color: #0f172a; text-transform: uppercase;">
              ${order?.orderStatus || "PENDING"}
            </span>
          </div>
          <div style="display: flex; justify-content: space-between; font-size: 13px; margin-bottom: 4px;">
            <span style="color: #64748b;">Payment Method:</span>
            <span style="font-weight: 700; color: #0f172a; text-transform: uppercase;">
              ${order?.payment?.method || "COD"}
            </span>
          </div>
          <div style="display: flex; justify-content: space-between; font-size: 13px;">
            <span style="color: #64748b;">Payment Status:</span>
            <span style="
              font-weight: 700;
              color: ${order?.payment?.status === "PAID" ? "#16a34a" : "#ea580c"};
              text-transform: uppercase;
            ">
              ${order?.payment?.status || "PENDING"}
            </span>
          </div>
        </div>
      </div>

      <!-- Items Table -->
      <div style="margin-bottom: 28px;">
        <table style="
          width: 100%;
          border-collapse: collapse;
          border: 1px solid #e2e8f0;
          border-radius: 10px;
          overflow: hidden;
        ">
          <thead>
            <tr style="background: #f1f5f9; color: #334155; font-size: 12px; text-transform: uppercase; letter-spacing: 0.5px;">
              <th style="padding: 12px 16px; text-align: left; border-bottom: 1px solid #e2e8f0;">Item</th>
              <th style="padding: 12px 16px; text-align: right; border-bottom: 1px solid #e2e8f0;">Unit Price</th>
              <th style="padding: 12px 16px; text-align: center; border-bottom: 1px solid #e2e8f0;">Qty</th>
              <th style="padding: 12px 16px; text-align: right; border-bottom: 1px solid #e2e8f0;">Total</th>
            </tr>
          </thead>
          <tbody>
            ${items
              .map(
                (item, index) => html`
              <tr style="border-bottom: 1px solid #e2e8f0; font-size: 13px; background: ${index % 2 === 0 ? "#ffffff" : "#f8fafc"};">
                <td style="padding: 12px 16px;">
                  <div style="font-weight: 600; color: #0f172a;">${item.productName}</div>
                  ${
                    item.sku
                      ? html`<div style="font-size: 11px; color: #64748b; margin-top: 2px;">SKU: ${item.sku}</div>`
                      : ""
                  }
                  ${
                    item.selectedVariants && Object.keys(item.selectedVariants).length > 0
                      ? html`<div style="font-size: 11px; color: #64748b; margin-top: 2px;">${Object.entries(
                          item.selectedVariants
                        )
                          .map(([k, v]) => `${k}: ${v}`)
                          .join(" • ")}</div>`
                      : ""
                  }
                </td>
                <td style="padding: 12px 16px; text-align: right; color: #334155;">
                  ${formatCurrency(item.salePrice || item.price)}
                </td>
                <td style="padding: 12px 16px; text-align: center; font-weight: 600; color: #0f172a;">
                  ${item.quantity}
                </td>
                <td style="padding: 12px 16px; text-align: right; font-weight: 700; color: #0f172a;">
                  ${formatCurrency((item.salePrice || item.price) * item.quantity)}
                </td>
              </tr>
            `
              )}
          </tbody>
        </table>
      </div>

      <!-- Financial Totals -->
      <div style="display: flex; justify-content: flex-end; margin-bottom: 28px;">
        <div style="
          width: 320px;
          background: #f8fafc;
          border: 1px solid #e2e8f0;
          border-radius: 12px;
          padding: 16px;
        ">
          <div style="display: flex; justify-content: space-between; font-size: 13px; margin-bottom: 8px; color: #475569;">
            <span>Subtotal:</span>
            <span style="font-weight: 600; color: #0f172a;">${formatCurrency(pricing?.subtotal || 0)}</span>
          </div>

          ${
            pricing?.shippingCharge
              ? html`
          <div style="display: flex; justify-content: space-between; font-size: 13px; margin-bottom: 8px; color: #475569;">
            <span>Shipping:</span>
            <span style="font-weight: 600; color: #0f172a;">${formatCurrency(pricing.shippingCharge)}</span>
          </div>
          `
              : ""
          }

          ${
            pricing?.tax && pricing.tax > 0
              ? html`
          <div style="display: flex; justify-content: space-between; font-size: 13px; margin-bottom: 8px; color: #475569;">
            <span>Tax:</span>
            <span style="font-weight: 600; color: #0f172a;">${formatCurrency(pricing.tax)}</span>
          </div>
          `
              : ""
          }

          ${
            memberDiscount > 0
              ? html`
          <div style="display: flex; justify-content: space-between; font-size: 13px; margin-bottom: 8px; color: #16a34a;">
            <span>Registration Discount:</span>
            <span style="font-weight: 600;">-${formatCurrency(memberDiscount)}</span>
          </div>
          `
              : ""
          }

          ${
            otherDiscount > 0
              ? html`
          <div style="display: flex; justify-content: space-between; font-size: 13px; margin-bottom: 8px; color: #16a34a;">
            <span>Discount (${order?.coupon?.code || "Coupon"}):</span>
            <span style="font-weight: 600;">-${formatCurrency(otherDiscount)}</span>
          </div>
          `
              : ""
          }

          <div style="
            display: flex;
            justify-content: space-between;
            align-items: center;
            border-top: 2px solid #e2e8f0;
            padding-top: 10px;
            margin-top: 8px;
            font-size: 16px;
            font-weight: 800;
            color: #0f172a;
          ">
            <span>Total Payable:</span>
            <span style="color: #ea580c;">${formatCurrency(pricing?.total || 0)}</span>
          </div>
        </div>
      </div>

      <!-- Customer Note if present -->
      ${
        order?.customerNote
          ? html`
      <div style="
        background: #f1f5f9;
        border-left: 4px solid #f97316;
        padding: 12px 16px;
        border-radius: 4px;
        font-size: 12px;
        color: #334155;
        margin-bottom: 24px;
      ">
        <strong>Customer Note:</strong> ${order.customerNote}
      </div>
      `
          : ""
      }

      <!-- Footer -->
      <div style="
        border-top: 1px solid #e2e8f0;
        padding-top: 20px;
        text-align: center;
        color: #94a3b8;
        font-size: 12px;
      ">
        <p style="margin: 0; font-weight: 600; color: #475569;">
          Thank you for ordering with ${shop.name}!
        </p>
        <p style="margin: 4px 0 0 0;">
          ${shop.phone && html`For support or order inquiries, call or WhatsApp us at <strong>${shop.phone}</strong>`}
          ${shop.phone && shop.website && " • "}
          ${shop.website && html`Visit us at <strong>${shop.website}</strong>`}
        </p>
      </div>
    </div>
  `;

}

/**
 * An empty page of its own to draw the invoice in. html2canvas stops at the `lab()` colours
 * of the shop's stylesheet, which reach every element of the shop's own page. Nothing in it
 * can run a script either.
 */
async function openBlankPage() {
  const frame = document.createElement("iframe");
  frame.setAttribute("sandbox", "allow-same-origin");
  frame.setAttribute("aria-hidden", "true");
  frame.style.cssText = `position:fixed;top:0;left:-9999px;width:${INVOICE_WIDTH}px;height:1200px;border:0`;
  const loaded = new Promise((resolve) => frame.addEventListener("load", resolve, { once: true }));
  frame.srcdoc = "<!doctype html><html><body style='margin:0;background:#ffffff'></body></html>";
  document.body.appendChild(frame);
  await loaded;
  return frame;
}

/**
 * html2canvas measures how high a letter stands with a tiny picture beside a text, on the
 * shop's own page. There every picture is a block, and all text came out too low.
 */
function measurePicturesInline() {
  const style = document.createElement("style");
  style.textContent = 'body > div > img[src^="data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP"] { display: inline !important }';
  document.head.appendChild(style);
  return style;
}

export const formateDownloadInvoice = async (order: IOrder, settings?: IAppSettings | null) => {
  const [{ default: JsPDF }, { default: html2canvas }] = await Promise.all([
    import("jspdf"),
    import("html2canvas"),
  ]);

  const frame = await openBlankPage();
  const measuring = measurePicturesInline();
  try {
    const page = frame.contentDocument!.body;
    page.innerHTML = invoiceHtml(order, settings).text;

    const canvas = await html2canvas(page, {
      scale: 2,
      useCORS: true,
      backgroundColor: "#ffffff",
      width: INVOICE_WIDTH,
      windowWidth: INVOICE_WIDTH,
      height: page.scrollHeight,
    });

    const imgData = canvas.toDataURL("image/png");
    const pdf = new JsPDF({ orientation: "p", unit: "mm", format: "a4", compress: true });

    const pdfWidth = pdf.internal.pageSize.getWidth();
    const pdfHeight = pdf.internal.pageSize.getHeight();
    const imgWidth = pdfWidth;
    const imgHeight = (canvas.height * pdfWidth) / canvas.width;

    let heightLeft = imgHeight;
    let position = 0;

    pdf.addImage(imgData, "PNG", 0, position, imgWidth, imgHeight);
    heightLeft -= pdfHeight;

    while (heightLeft > 0) {
      position = heightLeft - imgHeight;
      pdf.addPage();
      pdf.addImage(imgData, "PNG", 0, position, imgWidth, imgHeight);
      heightLeft -= pdfHeight;
    }

    pdf.save(`${shopContact(settings).fileName}-Invoice-${order?.invoiceNumber || "order"}.pdf`);
  } finally {
    measuring.remove();
    frame.remove();
  }
};
