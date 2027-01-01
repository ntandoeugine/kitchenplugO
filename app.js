const MENU = [
 {id:"chips-small",name:"Small Chips",price:25,group:"chips"},
 {id:"chips-medium",name:"Medium Chips",price:30,group:"chips"},
 {id:"chips-large",name:"Large Chips",price:35,group:"chips"},
 {id:"kota-basic",name:"Basic Kota",price:30,group:"kota"},
 {id:"kota-full-fire",name:"Full Fire",price:30,group:"kota"},
 {id:"kota-extra-full-fire",name:"Extra Full Fire",price:40,group:"kota"},
 {id:"kota-all-in-one",name:"All in One Kota",price:62,group:"kota"},
 {id:"kota-all-in-one-coke",name:"All in One + 500ml Coke",price:75,group:"kota"}
];
const cart = new Map();
const cfg = window.KITCHENPLUG_CONFIG || {};
const ready = cfg.SUPABASE_URL && !cfg.SUPABASE_URL.includes("PASTE_") && cfg.SUPABASE_PUBLISHABLE_KEY && !cfg.SUPABASE_PUBLISHABLE_KEY.includes("PASTE_");
const supabase = ready ? window.supabase.createClient(cfg.SUPABASE_URL,cfg.SUPABASE_PUBLISHABLE_KEY) : null;
function money(n){return "R"+n.toFixed(2).replace(".00","")}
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
const DESCRIPTIONS = {"chips-small":"A little crunch for the craving.","chips-medium":"The perfect everyday portion.","chips-large":"Go big on golden goodness.","kota-basic":"A classic kota, packed with flavour.","kota-full-fire":"A bold kota with a proper kick.","kota-extra-full-fire":"Extra flavour. Extra satisfaction.","kota-all-in-one":"The loaded favourite. All in one.","kota-all-in-one-coke":"All in One Kota with a 500ml Coke."};
function renderMenu(group,target){document.getElementById(target).innerHTML=MENU.filter(x=>x.group===group).map(x=>`<article class="item"><div class="item-visual"><img src="${FOOD_IMAGES[x.id]}" alt="${x.name}" loading="lazy"></div><div class="item-content"><div><h3>${x.name}</h3><p class="item-description">${DESCRIPTIONS[x.id]}</p><span class="price">${money(x.price)}</span></div><button type="button" data-add="${x.id}">＋ Add to cart</button></div></article>`).join("")}
function renderCart(){const el=document.getElementById("cart");if(!cart.size){el.innerHTML='<p class="muted">Choose food above to start your order.</p>'}else{el.innerHTML=[...cart].map(([id,q])=>{const x=MENU.find(m=>m.id===id);return `<div class="cart-row"><span>${x.name} × ${q}</span><strong>${money(x.price*q)}</strong><span><button type="button" data-minus="${id}" class="secondary">−</button> <button type="button" data-plus="${id}">+</button></span></div>`}).join("")}document.getElementById("total").textContent=money([...cart].reduce((s,[id,q])=>s+MENU.find(x=>x.id===id).price*q,0))}
document.addEventListener("click",e=>{const a=e.target.dataset.add,p=e.target.dataset.plus,m=e.target.dataset.minus;if(a)cart.set(a,(cart.get(a)||0)+1);if(p)cart.set(p,cart.get(p)+1);if(m){const n=cart.get(m)-1;if(n)cart.set(m,n);else cart.delete(m)}if(a||p||m)renderCart()});
renderMenu("chips","chips");renderMenu("kota","kota");renderCart();
function showMessage(t){document.getElementById("message").textContent=t}
document.getElementById("order-form").addEventListener("submit",async e=>{e.preventDefault();if(!cart.size)return showMessage("Please add food to your order.");if(!supabase)return showMessage("Supabase is not configured. Check config.js.");const btn=document.getElementById("place-order");btn.disabled=true;btn.textContent="Sending order…";try{const payload={customer_name:document.getElementById("customer-name").value.trim(),customer_phone:document.getElementById("customer-phone").value.trim(),items:[...cart].map(([id,quantity])=>({id,quantity}))};const {data,error}=await supabase.functions.invoke("place-order",{body:payload});if(error)throw error;if(!data?.tracking_code)throw new Error(data?.error||"Order could not be created.");cart.clear();renderCart();showMessage("Order received! Your order number is "+data.order_number+".");const t=document.getElementById("tracking");t.classList.remove("hidden");document.getElementById("tracking-info").textContent="Order "+data.order_number+": "+data.status+". Save this page to check updates.";localStorage.setItem("kp_tracking_code",data.tracking_code);localStorage.setItem("kp_order_number",data.order_number);const msg=`Hello KitchenPlug, I placed order ${data.order_number}. My name is ${payload.customer_name}. Please confirm my order.`;const link=document.createElement("a");link.href="https://wa.me/27720395629?text="+encodeURIComponent(msg);link.target="_blank";link.rel="noopener";link.className="whatsapp";link.textContent="Contact KitchenPlug on WhatsApp";document.getElementById("tracking").appendChild(link)}catch(err){showMessage("Order failed: "+(err.message||"Please try again."));}finally{btn.disabled=false;btn.textContent="Place order"}});
async function refreshStatus(){const code=localStorage.getItem("kp_tracking_code");if(!code)return;const {data,error}=await supabase.functions.invoke("order-status",{body:{tracking_code:code}});if(error||!data)return;document.getElementById("tracking-info").textContent=`Order ${localStorage.getItem("kp_order_number")}: ${data.status}${data.eta_minutes?` — estimated ${data.eta_minutes} minutes`:""}.`; }
document.getElementById("refresh-status").addEventListener("click",refreshStatus);
if(localStorage.getItem("kp_tracking_code")&&supabase){document.getElementById("tracking").classList.remove("hidden");refreshStatus();setInterval(refreshStatus,20000)}
