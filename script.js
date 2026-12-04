/* Get references to DOM elements */
const categoryFilter = document.getElementById("categoryFilter");
const productSearch = document.getElementById("productSearch");
const directionToggle = document.getElementById("toggleDirection");
const productsContainer = document.getElementById("productsContainer");
const chatForm = document.getElementById("chatForm");
const chatWindow = document.getElementById("chatWindow");
const selectedProductsList = document.getElementById("selectedProductsList");
const clearSelectionsButton = document.getElementById("clearSelections");
const generateRoutineButton = document.getElementById("generateRoutine");
const userInput = document.getElementById("userInput");
const sendButton = document.getElementById("sendBtn");
const WORKER_URL = "https://loreal-chatbot.thienkimk591.workers.dev/";
const SELECTED_PRODUCTS_KEY = "selectedProductIds";
let selectedProducts = [];
let allProducts = [];
let productsPromise;
let selectedCategory = "";
let searchKeyword = "";
let savedProductIds = loadSavedProductIds();
let conversationMessages = [
  {
    role: "system",
    content:
      "You are a beauty advisor. Create practical routines using the products provided. Use the full conversation to answer questions about the generated routine and related topics such as skincare, haircare, makeup, fragrance, and grooming. If asked about unrelated topics, politely redirect the user to beauty or routine questions. Format answers with short headings, clear numbered steps or bullets, and concise paragraphs. Add a relevant emoji to each routine heading and step, using examples like ☀️ morning, 🌙 evening, 🧼 cleansing, 💧 hydration, 🧴 moisturizer, and 🛡️ sun protection. Use emojis in tips when helpful, but don't add them to every sentence.",
  },
];
let isSendingMessage = false;
let hasGeneratedRoutine = false;

/* Show initial placeholder until user selects a category */
productsContainer.innerHTML = `
  <div class="placeholder-message">
    Choose a category or search for a product
  </div>
`;

/* Show the starting state for the selected products list */
updateSelectedProducts();

/* Load product data from JSON file */
async function loadProducts() {
  const response = await fetch("products.json");

  if (!response.ok) {
    throw new Error(`Could not load products (${response.status}).`);
  }

  const data = await response.json();
  return data.products;
}

/* Reuse one catalog request for startup and product filtering */
function getAllProducts() {
  if (!productsPromise) {
    productsPromise = loadProducts().then((products) => {
      allProducts = products;
      return products;
    });
  }

  return productsPromise;
}

/* Show products matching both the category and search text */
function renderFilteredProducts() {
  if (!selectedCategory && !searchKeyword) {
    productsContainer.innerHTML = `
      <div class="placeholder-message">
        Choose a category or search for a product
      </div>
    `;
    return;
  }

  const filteredProducts = allProducts.filter((product) => {
    const matchesCategory =
      !selectedCategory || product.category === selectedCategory;
    const productDetails =
      `${product.name} ${product.brand} ${product.category} ${product.description}`.toLowerCase();
    const matchesSearch = productDetails.includes(searchKeyword);

    return matchesCategory && matchesSearch;
  });

  displayProducts(filteredProducts);
}

/* Load products before applying either filter */
async function updateProductResults() {
  try {
    await getAllProducts();
    renderFilteredProducts();
  } catch (error) {
    productsContainer.innerHTML = `
      <div class="placeholder-message">
        Products couldn't be loaded. Please refresh the page and try again.
      </div>
    `;
    console.error("Unable to load products:", error);
  }
}

/* Restore saved product IDs from this browser */
function loadSavedProductIds() {
  try {
    const savedIds = localStorage.getItem(SELECTED_PRODUCTS_KEY);
    const productIds = savedIds ? JSON.parse(savedIds) : [];

    if (!Array.isArray(productIds) || !productIds.every(Number.isSafeInteger)) {
      throw new Error("Saved product selections are not a valid list of IDs.");
    }

    return productIds;
  } catch (error) {
    chatWindow.textContent =
      "⚠️ Saved products couldn't be loaded. You can still select products.";
    console.error("Unable to load saved product selections:", error);
    return [];
  }
}

/* Save only product IDs so the current catalog supplies product details */
function saveSelectedProductIds() {
  try {
    const productIds = selectedProducts.map((product) => product.id);
    localStorage.setItem(SELECTED_PRODUCTS_KEY, JSON.stringify(productIds));
  } catch (error) {
    chatWindow.textContent =
      "⚠️ Your selections couldn't be saved. Check your browser storage settings.";
    console.error("Unable to save product selections:", error);
  }
}

/* Load the catalog and restore any saved selections */
async function initializeProducts() {
  try {
    await getAllProducts();
    selectedProducts = allProducts.filter((product) =>
      savedProductIds.includes(product.id)
    );
    updateSelectedProducts();
  } catch (error) {
    chatWindow.textContent =
      "⚠️ Products couldn't be loaded. Please refresh the page and try again.";
    console.error("Unable to load products:", error);
  }
}

initializeProducts();

/* Create HTML for displaying product cards */
function displayProducts(products) {
  if (products.length === 0) {
    productsContainer.innerHTML = `
      <div class="placeholder-message">
        No matching products found. Try another search.
      </div>
    `;
    return;
  }

  productsContainer.innerHTML = products
    .map(
      (product) => `
    <div class="product-card" data-id="${product.id}" role="checkbox"
      aria-checked="false" tabindex="0">
      <img src="${product.image}" alt="${product.name}">
      <div class="product-info">
        <h3>${product.name}</h3>
        <p>${product.brand}</p>
        <button
          type="button"
          class="description-btn"
          aria-expanded="false"
          aria-controls="description-${product.id}"
        >
          View description
        </button>
        <p
          id="description-${product.id}"
          class="product-description"
          hidden
        >
          ${product.description}
        </p>
      </div>
    </div>
  `
    )
    .join("");

  updateProductHighlights();
}

function toggleProduct(product) {
  const isSelected = selectedProducts.some(
    (p) => p.id === product.id
  );

  if (isSelected) {
    // Remove product if already selected
    selectedProducts = selectedProducts.filter(
      (p) => p.id !== product.id
    );
  } else {
    // Add product if not selected
    selectedProducts.push(product);
  }

  saveSelectedProductIds();
  updateSelectedProducts();
  updateProductHighlights();
}

/* Update the visual highlight on product cards */
function updateProductHighlights() {
  const cards = productsContainer.querySelectorAll(".product-card");

  cards.forEach((card) => {
    const productId = Number(card.dataset.id);
    const isSelected = selectedProducts.some(
      (product) => product.id === productId
    );

    card.classList.toggle("selected", isSelected);
    card.setAttribute("aria-checked", isSelected);
  });
}

/* Let users select or unselect a product by clicking its card */
productsContainer.addEventListener("click", (event) => {
  const descriptionButton = event.target.closest(".description-btn");

  if (descriptionButton) {
    const card = descriptionButton.closest(".product-card");
    const description = card.querySelector(".product-description");
    const isExpanded = descriptionButton.getAttribute("aria-expanded") === "true";

    // Hide or show the description and update the button text
    description.hidden = isExpanded;
    descriptionButton.setAttribute("aria-expanded", !isExpanded);
    descriptionButton.textContent = isExpanded
      ? "View description"
      : "Hide description";
    return;
  }

  const card = event.target.closest(".product-card");

  if (card) {
    const productId = Number(card.dataset.id);
    const product = allProducts.find((item) => item.id === productId);

    if (product) {
      toggleProduct(product);
    }
  }
});

/* Allow keyboard users to select or unselect a card too */
productsContainer.addEventListener("keydown", (event) => {
  if (event.key === "Enter" || event.key === " ") {
    if (event.target.closest(".description-btn")) {
      return;
    }

    const card = event.target.closest(".product-card");

    if (card) {
      event.preventDefault();
      card.click();
    }
  }
});

function updateSelectedProducts() {
  clearSelectionsButton.disabled = selectedProducts.length === 0;

  if (selectedProducts.length === 0) {
    selectedProductsList.innerHTML = `
      <p>No products selected yet.</p>
    `;
    return;
  }

  selectedProductsList.innerHTML = selectedProducts
    .map((product) => `
      <div class="selected-product">
        <span>${product.brand} - ${product.name}</span>

        <button
          type="button"
          class="remove-btn"
          data-id="${product.id}"
        >
          Remove
        </button>
      </div>
    `)
    .join("");
}

/* Clear the saved product selection */
clearSelectionsButton.addEventListener("click", () => {
  selectedProducts = [];
  saveSelectedProductIds();
  updateSelectedProducts();
  updateProductHighlights();
});

/* Remove a product from the selected list */
selectedProductsList.addEventListener("click", (event) => {
  const removeButton = event.target.closest(".remove-btn");

  if (removeButton) {
    const productId = Number(removeButton.dataset.id);
    const product = allProducts.find((item) => item.id === productId);

    if (product) {
      toggleProduct(product);
    }
  }
});

/* Update results whenever the user changes either filter */
categoryFilter.addEventListener("change", (event) => {
  selectedCategory = event.target.value;
  updateProductResults();
});

productSearch.addEventListener("input", (event) => {
  searchKeyword = event.target.value.trim().toLowerCase();
  updateProductResults();
});

/* Switch the page layout between left-to-right and right-to-left */
directionToggle.addEventListener("click", () => {
  const isRightToLeft = document.documentElement.dir !== "rtl";
  document.documentElement.dir = isRightToLeft ? "rtl" : "ltr";
  directionToggle.setAttribute("aria-pressed", isRightToLeft);
  directionToggle.textContent = isRightToLeft ? "Switch to LTR" : "Toggle RTL";
});

/* Send the conversation to the class Worker and show its reply */
async function sendMessage(message, isRoutineRequest = false) {
  if (isSendingMessage) {
    return;
  }

  isSendingMessage = true;
  generateRoutineButton.disabled = true;
  sendButton.disabled = true;
  userInput.disabled = true;
  chatWindow.textContent = "✨ Preparing your beauty advice...";
  conversationMessages.push({ role: "user", content: message });

  try {
    const response = await fetch(WORKER_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ messages: conversationMessages, webSearch: true }),
    });

    const data = await response.json();

    if (!response.ok) {
      let errorDetails = data.error;

      if (errorDetails && typeof errorDetails === "object") {
        errorDetails = errorDetails.message || JSON.stringify(errorDetails);
      }

      throw new Error(
        `Worker request failed (${response.status}): ${
          errorDetails || "No error details were returned."
        }`
      );
    }

    if (
      !data.choices ||
      !data.choices[0] ||
      !data.choices[0].message ||
      !data.choices[0].message.content
    ) {
      throw new Error("The Worker response did not include an answer.");
    }

    const reply = data.choices[0].message.content;
    conversationMessages.push({ role: "assistant", content: reply });
    if (isRoutineRequest) {
      hasGeneratedRoutine = true;
    }

    const formattedReply = DOMPurify.sanitize(
      marked.parse(reply, { breaks: true })
    );
    const heading = isRoutineRequest
      ? "✨🧴 Your personalized routine 🌿"
      : "💬✨ Beauty advisor";

    chatWindow.innerHTML = `
      <article class="assistant-message">
        <h3 class="assistant-message-heading">${heading}</h3>
        <div class="assistant-message-content">${formattedReply}</div>
      </article>
    `;

  } catch (error) {
    conversationMessages.pop();
    const errorMessage =
      error instanceof Error ? error.message : "An unexpected error occurred.";
    chatWindow.textContent = `⚠️ ${errorMessage}`;
    console.error("Unable to get a response from the Worker:", error);
  } finally {
    isSendingMessage = false;
    generateRoutineButton.disabled = false;
    sendButton.disabled = false;
    userInput.disabled = false;
  }
}

/* Generate a routine using only the selected products */
generateRoutineButton.addEventListener("click", () => {
  if (selectedProducts.length === 0) {
    chatWindow.textContent = "🛍️ Select at least one product to generate a routine.";
    return;
  }

  const productsForRoutine = selectedProducts.map((product) => ({
    name: product.name,
    brand: product.brand,
    category: product.category,
    description: product.description,
  }));

  sendMessage(
    `Create a personalized routine using only these selected products. Here are the product details as JSON:\n${JSON.stringify(
      productsForRoutine,
      null,
      2
    )}`,
    true
  );
});

/* Send follow-up questions with the conversation history */
chatForm.addEventListener("submit", (e) => {
  e.preventDefault();

  const message = userInput.value.trim();

  if (!hasGeneratedRoutine) {
    chatWindow.textContent = "✨ Generate a routine first, then ask a follow-up question.";
    return;
  }

  if (message) {
    sendMessage(message);
    userInput.value = "";
  }
});
