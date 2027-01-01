
const cfg = window.KITCHENPLUG_CONFIG || {};

const configured =
  cfg.SUPABASE_URL &&
  !cfg.SUPABASE_URL.includes("PASTE_") &&
  cfg.SUPABASE_PUBLISHABLE_KEY &&
  !cfg.SUPABASE_PUBLISHABLE_KEY.includes("PASTE_");

const sb = configured
  ? window.supabase.createClient(
      cfg.SUPABASE_URL,
      cfg.SUPABASE_PUBLISHABLE_KEY
    )
  : null;

const $ = id => document.getElementById(id);

let allOrders = [];
let activeCategory = "awaiting_approval";
let channel = null;

const categories = {
  awaiting_approval: {
    title: "Pending Orders",
    count: "count-pending"
  },
  accepted: {
    title: "Accepted Orders",
    count: "count-accepted"
  },
  ready: {
    title: "Ready Orders",
    count: "count-ready"
  },
  rejected: {
    title: "Rejected Orders",
    count: "count-rejected"
  }
};

// ADMIN LOGIN
$("login-form").addEventListener("submit", async e => {
  e.preventDefault();

  if (!sb) {
    $("login-message").textContent =
      "Add Supabase settings in config.js first.";
    return;
  }

  $("login-message").textContent = "Signing in...";

  const { error } = await sb.auth.signInWithPassword({
    email: $("email").value,
    password: $("password").value
  });

  if (error) {
    $("login-message").textContent = error.message;
    return;
  }

  await load();
});

// SIGN OUT
$("logout").addEventListener("click", async () => {
  if (channel) {
    await sb.removeChannel(channel);
    channel = null;
  }

  await sb.auth.signOut();

  $("dashboard").classList.add("hidden");
  $("login-panel").classList.remove("hidden");
});

// LOAD DASHBOARD
async function load() {
  const {
    data: { user },
    error
  } = await sb.auth.getUser();

  if (error || !user) {
    $("login-panel").classList.remove("hidden");
    return;
  }

  if (user.app_metadata?.role !== "admin") {
    $("login-message").textContent =
      "This account is not authorised as an admin.";

    await sb.auth.signOut();
    return;
  }

  $("login-panel").classList.add("hidden");
  $("dashboard").classList.remove("hidden");

  await orders();

  if (!channel) {
    channel = sb
      .channel("kp-orders")
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "orders"
        },
        () => orders()
      )
      .subscribe();
  }
}

// GET ORDERS FROM SUPABASE
async function orders() {
  $("admin-message").textContent = "Loading orders...";

  const { data, error } = await sb
    .from("orders")
    .select("*")
    .order("created_at", { ascending: false });

  if (error) {
    $("admin-message").textContent = error.message;
    return;
  }

  allOrders = data || [];

  $("admin-message").textContent = "";

  updateCounts();
  renderOrders();
}

// UPDATE CATEGORY COUNTS
function updateCounts() {
  Object.keys(categories).forEach(status => {
    const count = allOrders.filter(
      order => order.status === status
    ).length;

    $(categories[status].count).textContent = count;
  });
}

// DISPLAY SELECTED CATEGORY
function renderOrders() {
  const heading = categories[activeCategory].title;

  $("category-heading").textContent = heading;

  const filtered = allOrders.filter(
    order => order.status === activeCategory
  );

  if (!filtered.length) {
    $("orders").innerHTML =
      `<div class="empty-orders">No ${heading.toLowerCase()}.</div>`;
    return;
  }

  $("orders").innerHTML = filtered.map(order => {
    const items = (order.items || []).map(item =>
      `<p>${safe(item.name)} × ${Number(item.quantity) || 0}
      — R${Number(item.line_total || 0).toFixed(2)}</p>`
    ).join("");

    let actions = "";

    if (order.status === "awaiting_approval") {
      actions = `
        <label>
          Estimated preparation time (minutes)
          <input
            type="number"
            min="1"
            max="240"
            id="eta-${safe(order.id)}"
            value="${Number(order.eta_minutes) || 20}"
          >
        </label>

        <div class="admin-actions">
          <button type="button" data-action="accept" data-id="${safe(order.id)}">
            Accept Order
          </button>

          <button type="button" class="secondary"
            data-action="reject" data-id="${safe(order.id)}">
            Reject Order
          </button>
        </div>
      `;
    }

    if (order.status === "accepted") {
      actions = `
        <div class="admin-actions">
          <button type="button" data-action="ready" data-id="${safe(order.id)}">
            Mark as Ready
          </button>

          <button type="button" class="secondary"
            data-action="reject" data-id="${safe(order.id)}">
            Reject Order
          </button>
        </div>
      `;
    }

    if (order.status === "ready") {
      actions = `<p><b>This order is ready for collection.</b></p>`;
    }

    if (order.status === "rejected") {
      actions = `<p><b>This order has been rejected.</b></p>`;
    }

    return `
      <article class="admin-order">
        <h3>Order #${safe(order.order_number)}</h3>

        <p>
          <span class="order-status">${safe(order.status)}</span>
        </p>

        <p>
          <b>Customer:</b> ${safe(order.customer_name)}
        </p>

        <p>
          <b>Phone:</b> ${safe(order.customer_phone)}
        </p>

        <div>
          <b>Order items:</b>
          ${items}
        </div>

        <p><b>Total: R${Number(order.total || 0).toFixed(2)}</b></p>

        ${order.status === "accepted" && order.eta_minutes
          ? `<p><b>Preparation time:</b> ${Number(order.eta_minutes)} minutes</p>`
          : ""
        }

        ${actions}
      </article>
    `;
  }).join("");
}

// SWITCH CATEGORY
document.querySelectorAll(".category-tab").forEach(button => {
  button.addEventListener("click", () => {
    activeCategory = button.dataset.category;

    document.querySelectorAll(".category-tab").forEach(tab => {
      tab.classList.toggle("active", tab === button);
    });

    renderOrders();
  });
});

// ACCEPT / READY / REJECT ACTIONS
document.addEventListener("click", async e => {
  const button = e.target.closest("button[data-action][data-id]");

  if (!button) return;

  const id = button.dataset.id;
  const action = button.dataset.action;

  let update = {};

  if (action === "accept") {
    const etaInput = $("eta-" + id);
    const eta = Number(etaInput?.value);

    if (!Number.isInteger(eta) || eta < 1 || eta > 240) {
      alert("Enter a preparation time between 1 and 240 minutes.");
      return;
    }

    update = {
      status: "accepted",
      eta_minutes: eta
    };
  } else if (action === "ready") {
    update = {
      status: "ready"
    };
  } else if (action === "reject") {
    update = {
      status: "rejected"
    };
  } else {
    return;
  }

  const originalText = button.textContent;
  button.disabled = true;
  button.textContent = "Updating...";

  const { error } = await sb
    .from("orders")
    .update(update)
    .eq("id", id);

  if (error) {
    alert("Could not update order: " + error.message);
    button.disabled = false;
    button.textContent = originalText;
    return;
  }

  await orders();
});

// HTML SAFETY
function safe(value) {
  return String(value ?? "").replace(/[&<>"']/g, char => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;"
  }[char]));
}

// RESTORE EXISTING ADMIN SESSION
(async () => {
  if (!sb) {
    $("login-message").textContent =
      "Supabase configuration could not be loaded.";
    return;
  }

  const {
    data: { session }
  } = await sb.auth.getSession();

  if (session) {
    await load();
  }
})();
