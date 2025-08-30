// --- Globals & DOM refs ---
let formData = new FormData();
let uploadContainer = [];

const token = localStorage.getItem("token"); // unified token var
const productName = document.getElementById("productName");
const productDescription = document.getElementById("productDescription");
const basePrice = document.getElementById("basePrice");
const StockQuantity = document.getElementById("StockQuantity");
const discount = document.getElementById("discount");
const discountType = document.getElementById("discount-type");
const quantityEl = document.querySelector("#quantityKg");
const selectedCategoriesDiv = document.getElementById("selectedCategories");

// --- File preview (unchanged behavior) ---
document
  .getElementById("productImage")
  .addEventListener("change", async function (event) {
    const files = event.target.files;
    if (files.length === 0) return alert("No files selected");

    const previewContainer = document.getElementById("imagePreviewContainer");

    for (const file of files) {
      formData.append("images[]", file);

      const reader = new FileReader();
      reader.onload = function (e) {
        const previewDiv = document.createElement("div");
        previewDiv.classList.add(
          "relative",
          "w-40",
          "h-40",
          "lg:w-56",
          "lg:h-56",
          "rounded-lg",
          "overflow-hidden",
          "bg-gray-100"
        );
        previewDiv.innerHTML = `
        <img src="${e.target.result}" alt="Preview" class="w-full h-full object-cover">
        <button class="absolute top-2 right-2 p-2 bg-white rounded-full shadow-sm hover:bg-gray-200">
            <i class="ri-close-line text-lg"></i>
        </button>
      `;
        previewContainer.appendChild(previewDiv);
        previewDiv
          .querySelector("button")
          .addEventListener("click", function () {
            previewDiv.remove();
          });
      };
      reader.readAsDataURL(file);
    }
  });

// --- Helpers ---
function escapeHTML(str = "") {
  return String(str)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

/**
 * Match a select option by either option.value or option.text (case-insensitive),
 * with tolerance for dashes vs spaces (e.g. "no-discount" vs "No Discount").
 */
function setSelectValueByTextOrValue(selectEl, desired) {
  if (!selectEl) return;
  const desiredNorm = String(desired ?? "")
    .trim()
    .toLowerCase()
    .replace(/-/g, " ");
  if (!desiredNorm) {
    selectEl.selectedIndex = 0;
    return;
  }
  for (const opt of Array.from(selectEl.options)) {
    const val = String(opt.value ?? "")
      .trim()
      .toLowerCase()
      .replace(/-/g, " ");
    const txt = String(opt.text ?? "")
      .trim()
      .toLowerCase()
      .replace(/-/g, " ");
    if (val === desiredNorm || txt === desiredNorm) {
      selectEl.value = opt.value;
      return;
    }
  }
  // fallback to first option
  selectEl.selectedIndex = 0;
}

/**
 * Parse variants string into grams (number). Examples:
 * "150kg" -> 150000
 * "150 kg" -> 150000
 * "150g" -> 150
 * "1.5kg" -> 1500
 * "2 lbs" -> 907 (approx)
 * If parsing fails, returns empty string.
 */
function parseVariantsToGrams(variantsStr) {
  if (!variantsStr && variantsStr !== 0) return "";
  const s = String(variantsStr).trim().toLowerCase();
  // find numeric portion (support comma or dot)
  const numMatch = s.match(/[\d.,]+/);
  if (!numMatch) return "";
  const rawNum = numMatch[0].replace(",", ".");
  const num = parseFloat(rawNum);
  if (Number.isNaN(num)) return "";

  if (s.includes("kg")) return Math.round(num * 1000);
  if (s.includes("g") && !s.includes("kg")) return Math.round(num);
  if (s.includes("lb") || s.includes("lbs") || s.includes("pound"))
    return Math.round(num * 453.592);
  // if unit not present, assume grams if number is sufficiently large else return the number (assume grams)
  if (num > 1000) return Math.round(num); // already likely grams
  return Math.round(num); // treat as grams by default
}

// --- Read productId (edit mode) ---
const urlParams = new URLSearchParams(window.location.search);
const productId = urlParams.get("id");
console.log("productId:", productId);

// --- Page load defaults for Create mode ---
document.addEventListener("DOMContentLoaded", () => {
  if (!productId) {
    if (discount) discount.value = "0";
    if (discountType) setSelectValueByTextOrValue(discountType, "No Discount");
    // optional: set quantity default to 1g (uncomment if desired)
    // if (quantityEl) quantityEl.value = "1";
  }
});

// --- Submit handler ---
document.getElementById("submitButton").addEventListener("click", async (e) => {
  e.preventDefault();

  const button = document.getElementById("submitButton");
  const spinner = document.createElement("span");
  spinner.classList.add("spinner");
  button.appendChild(spinner);

  // ensure discount fields are present
  if (!discountType.value || !discountType.value.toString().trim()) {
    if (discountType.options && discountType.options.length > 0) {
      discountType.value = discountType.options[0].value;
    } else {
      discountType.value = "No Discount";
    }
  }
  if (!discount.value || !discount.value.toString().trim())
    discount.value = "0";

  // collect selected category spans
  const spans = document.querySelectorAll("#selectedCategories span[data-id]");
  let spanData = [];
  spans.forEach((span) => {
    spanData.push({
      text: span.textContent,
      dataId: span.getAttribute("data-id"),
    });
  });

  // Validate required fields
  if (
    !productName.value.trim() ||
    !basePrice.value.trim() ||
    !StockQuantity.value.trim() ||
    !quantityEl.value.toString().trim()
  ) {
    Swal.fire("Error", "Please fill out all required fields.", "error");
    spinner.remove();
    return;
  }

  // Validate discount: if discount type is not "no discount", then discount must be > 0.
  if (
    String(discountType.value).trim().toLowerCase().replace(/-/g, " ") !==
      "no discount" &&
    parseFloat(discount.value) <= 0
  ) {
    Swal.fire(
      "Error",
      "Please enter a valid discount value for the selected discount type.",
      "error"
    );
    spinner.remove();
    return;
  }

  // Build a fresh FormData to avoid duplicates on repeated submits
  const fd = new FormData();
  // copy any images appended previously into the new FormData (if you kept them)
  // If you expect images to be appended only here, use formData; otherwise use fd.
  // For safety recreate: if you used global formData to append images, copy them:
  if (formData) {
    // copy files from global formData if present
    for (const pair of formData.entries()) {
      if (pair[0].startsWith("images")) {
        fd.append(pair[0], pair[1]);
      }
    }
  }

  fd.append("name", productName.value);
  fd.append("description", productDescription.value.trim() || "N/A");
  // accept BasePrice with various casing
  fd.append("BasePrice", basePrice.value);
  fd.append("StockQuantity", StockQuantity.value);
  fd.append("Discount", discount.value);
  fd.append("DiscountType", discountType.value);

  if (spanData[0] && spanData[0].dataId)
    fd.append("categoryId", spanData[0].dataId);

  fd.append("Variants", quantityEl.value); // server may expect a string or number; use the numeric grams you supply

  const selectedRadio = document.querySelector(
    'input[name="packaging"]:checked'
  );
  if (selectedRadio) fd.append("PackagingType", selectedRadio.value);

  // Decide endpoint
  const url = productId
    ? `https://afrimart-backend-2lrr.onrender.com/api/v1/product/${productId}`
    : `https://afrimart-backend-2lrr.onrender.com/api/v1/product/create/${
        (spanData[0] && spanData[0].dataId) || ""
      }`;

  try {
    const response = await fetch(url, {
      method: productId ? "PUT" : "POST",
      headers: {
        Authorization: `Bearer ${token}`,
      },
      body: fd,
    });

    if (response.ok) {
      const data = await response.json();
      Swal.fire({
        title: "Success!",
        text: `Product ${productId ? "updated" : "created"} successfully`,
        icon: "success",
        showConfirmButton: false,
        timer: 1500,
      }).then(() => window.location.reload());
    } else {
      const err = await response.json();
      Swal.fire({
        title: "Error!",
        text: err.message || "Operation failed",
        icon: "error",
      });
    }
  } catch (err) {
    console.error(err);
    Swal.fire({
      title: "Error!",
      text: "Network error occurred",
      icon: "error",
    });
  } finally {
    spinner.remove();
  }
});

// --- Edit mode: fetch product and populate ---
if (productId) {
  // adjust heading text if present
  const h1 = document.querySelector("h1");
  if (h1) h1.textContent = "Edit Product";
  const submitBtn = document.querySelector("#submitButton");
  if (submitBtn) submitBtn.textContent = "Update Product";

  async function fetchProductData() {
    try {
      const response = await fetch(
        `https://afrimart-backend-2lrr.onrender.com/api/v1/product/${productId}`,
        {
          headers: { Authorization: `Bearer ${token}` },
        }
      );

      if (!response.ok) {
        const err = await response.json();
        throw new Error(err.message || "Failed to fetch product");
      }

      const res = await response.json();
      // your backend may return { data: { ... } } or the product directly
      const product = res.data ?? res;
      populateForm(product);
    } catch (error) {
      console.error("Error fetching product:", error);
      Swal.fire({
        title: "Error!",
        text: "Failed to load product data",
        icon: "error",
      });
    }
  }

  function populateForm(product) {
    if (!product) return;

    // name & description
    productName.value = product.name ?? "";
    productDescription.value = product.description ?? product.description ?? "";

    // BasePrice (server uses BasePrice in your example)
    basePrice.value =
      product.BasePrice ?? product.basePrice ?? product.Baseprice ?? "";

    // StockQuantity
    StockQuantity.value = product.StockQuantity ?? product.stockQuantity ?? "";

    // Discount (support both Discount and discount)
    discount.value = product.Discount ?? product.discount ?? 0;

    // DiscountType - robust matching (handles "No Discount" or "no-discount")
    const incomingDiscountType =
      product.DiscountType ??
      product.discountType ??
      product.discount_type ??
      "No Discount";
    setSelectValueByTextOrValue(discountType, incomingDiscountType);

    // Variants / Quantity: parse smartly to grams for the numeric input
    const incomingVariants =
      product.Variants ??
      product.variants ??
      product.quantity ??
      product.qty ??
      "";
    const grams = parseVariantsToGrams(incomingVariants);
    if (grams !== "") {
      quantityEl.value = grams;
    } else if (typeof incomingVariants === "number") {
      // if backend stored numeric grams already
      quantityEl.value = incomingVariants;
    } else {
      // fallback: try to keep raw string if it is purely numeric
      const numeric = parseFloat(String(incomingVariants).replace(",", "."));
      if (!Number.isNaN(numeric)) quantityEl.value = numeric;
      // else leave blank
    }

    // Packaging
    if (product.PackagingType) {
      const radioInput = document.querySelector(
        `input[name="packaging"][value="${product.PackagingType}"]`
      );
      if (radioInput) radioInput.checked = true;
      else
        console.warn(
          `No matching packaging radio for ${product.PackagingType}`
        );
    }

    // Category: server returns category as object in your example
    if (product.category) {
      selectedCategoriesDiv.innerHTML = "";
      const catObj = product.category;
      const catName = catObj.name ?? catObj?.description ?? String(catObj);
      const catId = catObj._id ?? catObj.id ?? catObj;

      const categoryTag = document.createElement("span");
      categoryTag.className =
        "inline-flex items-center gap-1 px-3 py-1 bg-purple-100 text-purple-800 rounded-full text-sm";
      categoryTag.textContent = catName;
      categoryTag.setAttribute("data-id", catId);

      const removeBtn = document.createElement("button");
      removeBtn.innerHTML = "×";
      removeBtn.className = "hover:text-purple-950 ml-2";
      removeBtn.addEventListener("click", () => categoryTag.remove());

      categoryTag.appendChild(removeBtn);
      selectedCategoriesDiv.appendChild(categoryTag);
    }

    // Images
    if (
      product.file &&
      Array.isArray(product.file) &&
      product.file.length > 0
    ) {
      const imageContainer = document.getElementById("imagePreviewContainer");
      if (imageContainer) {
        imageContainer.innerHTML = "";
        product.file.forEach((url, index) => {
          if (!url) return;
          const previewDiv = document.createElement("div");
          previewDiv.className =
            "relative w-40 h-40 lg:w-56 lg:h-56 rounded-lg overflow-hidden bg-gray-100";
          previewDiv.innerHTML = `
            <img src="${url}" alt="Uploaded Image" class="w-full h-full object-cover">
            <button class="absolute top-2 right-2 p-2 bg-white rounded-full shadow-sm hover:bg-gray-200">
              <i class="ri-close-line text-lg"></i>
            </button>
          `;
          imageContainer.appendChild(previewDiv);
          previewDiv
            .querySelector("button")
            .addEventListener("click", () => previewDiv.remove());
        });
      }
    }
  }

  fetchProductData();
}

// --- Minimal category selection helpers (leave as-is or hook into your category code) ---
const selectedCategories = [];
function toggleCategorySelection(category) {
  const index = selectedCategories.findIndex((c) => c.id === category.id);
  if (index !== -1) selectedCategories.splice(index, 1);
  else selectedCategories.push(category);
  renderSelectedCategories();
}
function renderSelectedCategories() {
  const container = document.getElementById("selectedCategories");
  if (!container) return;
  container.innerHTML = "";
  selectedCategories.forEach((cat) => {
    const tag = document.createElement("span");
    tag.className =
      "inline-flex items-center gap-1 px-3 py-1 bg-purple-100 text-purple-800 rounded-full text-sm";
    tag.textContent = cat.name;
    const btn = document.createElement("button");
    btn.innerHTML = "×";
    btn.className = "ml-2 hover:text-purple-950";
    btn.addEventListener("click", () => toggleCategorySelection(cat));
    tag.appendChild(btn);
    container.appendChild(tag);
  });
}

// Helper to get selected variant labels if used elsewhere
function getSelectedVariants() {
  return Array.from(
    document.querySelectorAll('input[type="checkbox"]:checked')
  ).map((checkbox) =>
    checkbox.nextElementSibling
      ? checkbox.nextElementSibling.textContent.trim()
      : ""
  );
}
