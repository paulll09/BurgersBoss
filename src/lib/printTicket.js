function fmt(n) {
    return '$' + Number(n).toLocaleString('es-AR');
}

/* coupon_code comes from the public order insert → never trust it as HTML */
function escapeHTML(s) {
    return String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

function padNum(n) {
    return String(n).padStart(4, '0');
}

function buildHTML(order) {
    const date       = new Date(order.created_at);
    const dateStr    = date.toLocaleDateString('es-AR', { day: '2-digit', month: '2-digit', year: 'numeric' });
    const timeStr    = date.toLocaleTimeString('es-AR', { hour: '2-digit', minute: '2-digit' });
    const items      = Array.isArray(order.items) ? order.items : [];
    const deliveryFee = Number(order.delivery_fee) || 0;
    const discount   = Number(order.discount_amount) || 0;
    // total is net of discount and includes delivery → products subtotal before discount
    const subtotal   = order.total - deliveryFee + discount;
    const couponCode = escapeHTML(order.coupon_code ?? '');

    const itemsHTML = items.map(item => {
        const name = item.variantName ? `${item.name} (${item.variantName})` : item.name;
        const comboHTML  = item.comboOptionName ? `<div class="extra">> ${item.comboOptionName}</div>` : '';
        const extrasHTML = (item.extras ?? []).map(e =>
            `<div class="extra">+ ${e.name}</div>`
        ).join('');
        return `
            <div class="item">
                <span class="qty">${item.quantity}x</span>
                <span class="iname">${name}</span>
                <span class="iprice">${fmt(item.price * item.quantity)}</span>
            </div>
            ${comboHTML}${extrasHTML}
        `;
    }).join('');


    return `<!DOCTYPE html>
<html lang="es">
<head>
<meta charset="UTF-8">
<title>Comanda #${padNum(order.order_number)}</title>
<style>
  @page { size: 58mm auto; margin: 3mm 1.5mm; }
  * { margin: 0; padding: 0; box-sizing: border-box; color: #000 !important; }
  body {
    font-family: Arial, Helvetica, sans-serif;
    font-size: 12.5px;
    font-weight: bold;
    width: 54mm;
    color: #000;
    background: #fff;
    line-height: 1.3;
    -webkit-print-color-adjust: exact;
    print-color-adjust: exact;
  }
  .title {
    font-size: 18px;
    font-weight: 900;
    text-align: center;
    letter-spacing: 1px;
    margin: 4px 0 3px;
  }
  .solid { border-top: 2px solid #000; margin: 5px 0; }
  .dashed { border-top: 1px dashed #000; margin: 5px 0; }
  .row { margin: 2px 0; }
  .bold { font-weight: bold; }
  .item {
    display: flex;
    gap: 3px;
    margin: 4px 0 2px;
    font-size: 12.5px;
    font-weight: bold;
  }
  .qty   { flex-shrink: 0; width: 22px; font-weight: 900; }
  .iname { flex: 1; word-break: break-word; font-weight: bold; }
  .iprice { flex-shrink: 0; text-align: right; font-weight: bold; }
  .extra { font-size: 11.5px; padding-left: 15px; color: #000 !important; font-weight: bold; margin-bottom: 2px; }
  .total-row {
    display: flex;
    justify-content: space-between;
    font-weight: bold;
    font-size: 14px;
    margin: 4px 0 2px;
  }
  .meta { font-size: 12px; color: #000 !important; font-weight: bold; margin: 2px 0; }
  .address { font-size: 11.5px; color: #000 !important; font-weight: bold; margin: 2px 0; }
  .thanks {
    text-align: center;
    font-size: 12px;
    font-weight: bold;
    margin-top: 10px;
    line-height: 1.5;
  }
</style>
</head>
<body>
  <div class="title">BURGERS BOSS</div>
  <div class="solid"></div>

  <div class="row bold">Pedido #${padNum(order.order_number)}</div>
  <div class="row">${dateStr} &nbsp; ${timeStr}</div>
  <div class="row bold">Cliente: ${order.customer_name}</div>

  <div class="dashed"></div>

  ${itemsHTML}

  ${order.notes ? `<div class="dashed"></div><div class="meta bold">Aclaración: ${order.notes}</div>` : ''}

  <div class="solid"></div>

  ${deliveryFee > 0 || discount > 0 ? `
  <div class="total-row" style="font-size:12px;font-weight:bold">
    <span>Subtotal</span>
    <span>${fmt(subtotal)}</span>
  </div>
  ${discount > 0 ? `
  <div class="total-row" style="font-size:12px;font-weight:bold">
    <span>Cupon ${couponCode}</span>
    <span>-${fmt(discount)}</span>
  </div>` : ''}
  ${deliveryFee > 0 ? `
  <div class="total-row" style="font-size:12px;font-weight:bold">
    <span>Costo de envio</span>
    <span>${fmt(deliveryFee)}</span>
  </div>` : ''}
  <div style="border-top:1px dashed #000;margin:4px 0"></div>
  ` : ''}
  <div class="total-row">
    <span>TOTAL</span>
    <span>${fmt(order.total)}</span>
  </div>

  <div class="meta">${order.order_type === 'delivery' ? 'Envio a domicilio' : 'Retira en el local'}</div>

  <div class="dashed"></div>

  <div class="thanks">
    Muchas gracias<br>por elegirnos
  </div>
</body>
</html>`;
}

export function printTicket(order) {
    const win = window.open('', '_blank', 'width=380,height=650,scrollbars=no,toolbar=no');
    if (!win) {
        alert('Permitir ventanas emergentes para imprimir la comanda.');
        return;
    }
    win.document.write(buildHTML(order));
    win.document.close();
    win.focus();
    // Small delay to ensure styles are applied before print dialog
    setTimeout(() => {
        win.print();
        win.addEventListener('afterprint', () => win.close());
    }, 300);
}
