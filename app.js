
const MENU = [
  {id:"chips-small",name:"Small Chips",price:25,group:"chips",detail:"Chips · Small portion"},
  {id:"chips-medium",name:"Medium Chips",price:30,group:"chips",detail:"Chips · Medium portion"},
  {id:"chips-large",name:"Large Chips",price:35,group:"chips",detail:"Chips · Large portion"},
  {id:"kota-basic",name:"Basic Kota",price:30,group:"kota",detail:"Kota · Basic option"},
  {id:"kota-full-fire",name:"Full Fire",price:30,group:"kota",detail:"Kota · Full Fire option"},
  {id:"kota-extra-full-fire",name:"Extra Full Fire",price:40,group:"kota",detail:"Kota · Extra Full Fire option"},
  {id:"kota-all-in-one",name:"All in One Kota",price:62,group:"kota",detail:"Kota · All in One option"},
  {id:"kota-all-in-one-coke",name:"All in One + 500ml Coke",price:75,group:"kota",detail:"All in One Kota · Includes 500ml Coke"}
];

const FOOD_IMAGES = {
  "chips-small":"https://images.unsplash.com/photo-1573080496219-bb080dd4f877?auto=format&fit=crop&w=700&q=80",
  "chips-medium":"https://images.unsplash.com/photo-1630384060421-cb20d0e0649d?auto=format&fit=crop&w=700&q=80",
  "chips-large":"https://images.unsplash.com/photo-1518013431117-eb1465fa5752?auto=format&fit=crop&w=700&q=80",
  "kota-basic":"https://images.unsplash.com/photo-1568901346375-23c9450c58cd?auto=format&fit=crop&w=700&q=80",
  "kota-full-fire":"https://images.unsplash.com/photo-1553979459-d2229ba7433a?auto=format&fit=crop&w=700&q=80",
  "kota-extra-full-fire":"https://images.unsplash.com/photo-1568901346375-23c9450c58cd?auto=format&fit=crop&w=700&q=80",
  "kota-all-in-one":"https://images.unsplash.com/photo-1550547660-d9450f859349?auto=format&fit=crop&w=700&q=80",
  "kota-all-in-one-coke":"https://images.unsplash.com/photo-1561758033-d89a9ad46330?auto=format&fit=crop&w=700&q=80"
};

const cart = new Map();
const $ = id => document.getElementById(id);
const cfg = window.KITCHENPLUG_CONFIG || {};

const configured =
  cfg.SUPABASE_URL &&
  !cfg.SUPABASE_URL.includes("PASTE_") &&
  cfg.SUPABASE_PUBLISHABLE_KEY &&
  !cfg.SUPABASE_PUBLISHABLE_KEY.includes("PASTE_");

const supabaseClient = configured && window.supabase
  ? window.supabase.createClient(
      cfg.SUPABASE_URL,
      cfg.SUPABASE_PUBLISHABLE_KEY
    )
  : null;

const money = n =>
  "R" + Number(n).toFixed(2).replace(/\.00$/, "");

const escapeHtml = s =>
  String(s).replace(/[&<>"']/g, c => ({
    "&":"&amp;",
    "<":"&lt;",
    ">":"&gt;",
    '"':"&quot;",
    "'":"&#39;"
  }[c]));

function renderMenu(group, target) {
  const host = $(target);
  if (!host) return;

  host.innerHTML = MENU
    .filter(item => item.group === group)
    .map(item => `
      <article class="item">
        <div class="item-visual">
          <img src="${FOOD_IMAGES[item.id]}"
               alt="${escapeHtml(item.name)}"
               loading="lazy"
               onerror="this.style.display='none'">
        </div>
        <div class="item-content">
          <div class="item-copy">
            <span class="item-category">${group === "chips" ? "CHIPS" : "KOTA"}</span>
            <h3>${escapeHtml(item.name)}</h3>
            <p class="item-description">${escapeHtml(item.detail)}</p>
            <span class="price">${money(item.price)}</span>
          </div>
          <button type="button" class="add-button" data-add="${item.id}">
            ＋ Add to cart
          </button>
        </div>
      </article>
    `).join("");
}

function renderCart() {
  const host = $("cart");
  if (!host) return;

  if (!cart.size) {
    host.innerHTML =
      '<p class="muted">Your cart is empty. Choose something from the menu.</p>';
  } else {
    host.innerHTML = [...cart].map(([id, qty]) => {
      const item = MENU.find(x => x.id === id);

      return `
        <div class="cart-row">
          <div class="cart-item-name">
            <b>${escapeHtml(item.name)}</b>
            <small>${money(item.price)} each</small>
          </div>
          <div class="cart-quantity">
            <button type="button" class="secondary" data-minus="${id}">−</button>
            <b>${qty}</b>
            <button type="button" data-plus="${id}">+</button>
          </div>
          <strong>${money(item.price * qty)}</strong>
        </div>
      `;
    }).join("");
  }

  const total = [...cart].reduce(
    (sum, [id, qty]) =>
      sum + MENU.find(x => x.id === id).price * qty,
    0
  );

  $("total").textContent = money(total);

  const count = [...cart.values()].reduce((a, b) => a + b, 0);
  const countEl = $("cart-count");

  if (countEl) countEl.textContent = count;
}

function showMessage(message, isError = false) {
  const el = $("message");
  if (!el) return;

  el.textContent = message;
  el.classList.toggle("error-message", isError);
}

function updateWhatsAppLink(orderNumber) {
  const wa = $("order-whatsapp");
  if (!wa || !orderNumber) return;

  // The WhatsApp message contains ONLY the order number.
  wa.href =
    "https://wa.me/27720395629?text=" +
    encodeURIComponent(orderNumber);
}

function displayOrderStatus(data, orderNumber) {
  const info = $("tracking-info");
  if (!info) return;

  const status = data.status;

  const messages = {
    awaiting_approval: "Your order has been received and is awaiting approval.",
    accepted: "Your order has been accepted.",
    ready: "Your order is ready for collection!",
    rejected: "Unfortunately, your order has been rejected. Please contact us on WhatsApp."
  };

  let message =
    messages[status] || "Your order status is being updated.";

  // Show preparation time ONLY while the order is accepted.
  if (status === "accepted" && data.eta_minutes != null) {
    message += ` Estimated preparation time: ${data.eta_minutes} minutes.`;
  }

  info.textContent = `Order #${orderNumber}. ${message}`;
}

document.addEventListener("click", event => {
  const button = event.target.closest(
    "button[data-add],button[data-plus],button[data-minus]"
  );

  if (!button) return;

  const {add, plus, minus} = button.dataset;

  if (add) {
    cart.set(add, (cart.get(add) || 0) + 1);
  }

  if (plus) {
    cart.set(plus, (cart.get(plus) || 0) + 1);
  }

  if (minus) {
    const next = (cart.get(minus) || 0) - 1;

    if (next > 0) cart.set(minus, next);
    else cart.delete(minus);
  }

  renderCart();
});

renderMenu("chips", "chips");
renderMenu("kota", "kota");
renderCart();

$("order-form").addEventListener("submit", async event => {
  event.preventDefault();

  if (!cart.size) {
    return showMessage(
      "Your cart is empty. Add at least one menu item first.",
      true
    );
  }

  if (!supabaseClient) {
    return showMessage(
      "Ordering is not connected. Check config.js.",
      true
    );
  }

  const name = $("customer-name").value.trim();
  const phone = $("customer-phone").value.trim();

  if (name.length < 2 || phone.replace(/\D/g, "").length < 7) {
    return showMessage("Enter your name and a valid phone number.", true);
  }

  const button = $("place-order");
  button.disabled = true;
  button.textContent = "Submitting order…";

  showMessage("Sending your order…");

  try {
    const payload = {
      customer_name: name,
      customer_phone: phone,
      items: [...cart].map(([id, quantity]) => ({id, quantity}))
    };

    const {data, error} = await supabaseClient.functions.invoke(
      "place-order",
      {body: payload}
    );

    if (error) {
      let detail = error.message || "Request failed";

      try {
        const response = error.context;

        if (response && typeof response.json === "function") {
          const body = await response.clone().json();
          if (body.error) detail = body.error;
        }
      } catch (_) {}

      throw new Error(detail);
    }

    if (data?.error) throw new Error(data.error);

    if (!data?.tracking_code || !data?.order_number) {
      throw new Error("No order number or tracking code was returned.");
    }

    cart.clear();
    renderCart();

    localStorage.setItem("kp_tracking_code", data.tracking_code);
    localStorage.setItem("kp_order_number", data.order_number);

    $("tracking").classList.remove("hidden");

    displayOrderStatus(data, data.order_number);
    updateWhatsAppLink(data.order_number);

    showMessage(
      `Order placed successfully! Your order number is ${data.order_number}.`
    );

    $("tracking").scrollIntoView({
      behavior: "smooth",
      block: "center"
    });

    event.target.reset();

  } catch (err) {
    console.error("KitchenPlug order error:", err);

    showMessage(
      "Order not submitted: " + (err.message || "Please try again."),
      true
    );

  } finally {
    button.disabled = false;
    button.innerHTML = 'Place my order <span>→</span>';
  }
});

async function refreshStatus() {
  const code = localStorage.getItem("kp_tracking_code");
  const orderNumber = localStorage.getItem("kp_order_number");

  if (!code || !supabaseClient) return;

  const {data, error} = await supabaseClient.functions.invoke(
    "order-status",
    {body: {tracking_code: code}}
  );

  if (error) {
    console.error("KitchenPlug status error:", error);
    return;
  }

  if (data?.error || !data?.status) return;

  displayOrderStatus(data, orderNumber);

  // Keep the WhatsApp message limited to the order number.
  updateWhatsAppLink(orderNumber);
}

$("refresh-status").addEventListener("click", refreshStatus);

if (localStorage.getItem("kp_tracking_code")) {
  $("tracking").classList.remove("hidden");

  updateWhatsAppLink(localStorage.getItem("kp_order_number"));

  if (supabaseClient) {
    refreshStatus();
    setInterval(refreshStatus, 20000);
  }
}
