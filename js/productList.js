// js/productList.js
const productList = document.getElementById("productList");
const paginationContainer = document.getElementById("pagination");
const filterButtons = document.querySelectorAll(".filter-btn");

let currentPage = 1;
let totalPages = 1;
const limit = 10;
let activeFilter = "all"; // Default filter

async function fetchProducts(page = 1, filter = "all") {
  let url = `https://afrimart-backend-2lrr.onrender.com/api/v1/product/product-admin?page=${page}&limit=${limit}`;
  if (filter === "new") url += "&filterType=new";
  else if (filter === "low") url += "&filterType=lowStock";

  try {
    const response = await fetch(url);
    const result = await response.json();

    if (response.ok) {
      if (result.pagination) {
        currentPage = result.pagination.currentPage || page;
        totalPages = result.pagination.totalPages || 1;
      } else {
        currentPage = page;
        totalPages = 1;
      }
      renderProducts(result.data || []);
      renderPagination(
        result.pagination || {
          currentPage,
          totalPages,
          totalProducts: result.count || 0,
        }
      );
    } else {
      console.error("Error fetching products:", result.message);
    }
  } catch (error) {
    console.error("Network error:", error);
  }
}

function escapeHTML(str = "") {
  return String(str)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

function renderProducts(products) {
  productList.innerHTML = ""; // Clear existing products

  products.forEach((product) => {
    const tr = document.createElement("tr");
    tr.setAttribute("data-id", product._id);
    // subtle zebra + hover
    tr.className = "even:bg-gray-50 hover:bg-gray-100";

    const imgSrc = escapeHTML((product.file && product.file[0]) || "");
    const name = escapeHTML(product.name || "");
    const idShort = escapeHTML((product._id || "").slice(0, 10));
    const variants = escapeHTML(product.Variants || "");
    const categoryName = escapeHTML(product.category?.name || "Uncategorized");
    const stock = Number(product.StockQuantity || 0);
    const price = Number(product.BasePrice || 0).toFixed(2);

    tr.innerHTML = `
      <td class="px-2 py-2 whitespace-nowrap">
        <input type="checkbox" class="rounded text-blue-600">
      </td>

      <td class="px-2 py-2">
        <div class="flex items-center gap-2 min-w-0">
          <img src="${imgSrc}" alt="${
      name || "product"
    }" class="product-thumb flex-shrink-0">
          <div class="min-w-0">
            <div class="font-medium text-gray-900 truncate-max">${name}</div>
            <div class="text-sm text-gray-500 truncate-max">#${idShort}${
      product._id && product._id.length > 10 ? "…" : ""
    }</div>
            <div class="text-xs text-gray-400 truncate-max">${variants}</div>
          </div>
        </div>
      </td>

      <td class="px-2 py-2 hidden md:table-cell text-sm text-gray-500">
        <div class="truncate-max">${categoryName}</div>
      </td>

      <td class="px-2 py-2 whitespace-nowrap text-sm text-gray-500">
        ${escapeHTML(String(stock))} units
      </td>

      <td class="px-2 py-2 whitespace-nowrap text-sm text-gray-900">
        €${price}
      </td>

      <td class="px-2 py-2 whitespace-nowrap hidden lg:table-cell">
        <span class="px-2 inline-flex text-xs leading-5 font-semibold rounded-full ${
          stock > 0
            ? "bg-emerald-100 text-emerald-800"
            : "bg-rose-100 text-rose-800"
        }">
          ${stock > 0 ? "In Stock" : "Out of Stock"}
        </span>
      </td>

      <td class="px-2 py-2 whitespace-nowrap text-sm text-gray-500">
        <div class="flex gap-2">
          <button title="Edit product" data-id="${escapeHTML(
            product._id || ""
          )}" class="edit-btn action-btn bg-blue-50 text-blue-600 hover:bg-blue-100 border border-blue-100" aria-label="Edit">
            <i class="ri-pencil-line"></i>
          </button>

          <button title="Delete product" class="delete-btn action-btn bg-red-500 text-rose-600 hover:bg-rose-100 border border-rose-100" aria-label="Delete">
            <i class="ri-delete-bin-line"></i>
          </button>

          <button title="Quick view" class="view-btn action-btn bg-gray-50 text-gray-600 hover:bg-gray-100 border border-gray-100" aria-label="Quick view">
            <i class="ri-eye-line"></i>
          </button>
        </div>
      </td>
    `;

    productList.appendChild(tr);
  });

  // attach delegated listeners for edit/delete/view (safer than re-binding every time)
  productList.querySelectorAll(".edit-btn").forEach((btn) => {
    btn.addEventListener("click", (e) => {
      const id = e.currentTarget.getAttribute("data-id");
      // navigate to edit page or emit modal; adjust to your route
      window.location.href = `edit-product.html?id=${encodeURIComponent(id)}`;
    });
  });
  productList.querySelectorAll(".delete-btn").forEach((btn) => {
    btn.addEventListener("click", (e) => {
      const tr = e.currentTarget.closest("tr");
      const id = tr?.dataset?.id;
      if (!id) return;
      Swal.fire({
        title: "Confirm delete",
        text: "This will permanently remove the product.",
        icon: "warning",
        showCancelButton: true,
        confirmButtonText: "Delete",
        confirmButtonColor: "#e11d48",
      }).then((result) => {
        if (result.isConfirmed) {
          // call your delete endpoint (example)
          // fetch(`https://.../product/${id}`, {method:'DELETE', headers:{Authorization:`Bearer ${localStorage.getItem('token')}`}})
          //   .then(r=>r.json()).then(()=> { fetchProducts(currentPage, activeFilter); });
          tr.remove(); // optimistic UI remove — adapt to your delete response handling
          Swal.fire("Deleted!", "Product removed.", "success");
        }
      });
    });
  });
  productList.querySelectorAll(".view-btn").forEach((btn) => {
    btn.addEventListener("click", (e) => {
      const tr = e.currentTarget.closest("tr");
      const id = tr?.dataset?.id;
      // implement a quick modal or route
      Swal.fire({
        title: "Quick View",
        html: `Product ID: <strong>${escapeHTML(id || "")}</strong>`,
        icon: "info",
      });
    });
  });
}

function renderPagination(
  pagination = { currentPage: 1, totalPages: 1, totalProducts: 0 }
) {
  currentPage = pagination.currentPage || currentPage;
  totalPages = pagination.totalPages || totalPages;
  const totalProducts = pagination.totalProducts || 0;

  paginationContainer.innerHTML = `
    <div class="flex items-center justify-between w-full">
      <p class="text-sm text-gray-700">
        Showing <span class="font-medium">${
          (currentPage - 1) * limit + 1
        }</span>
        to <span class="font-medium">${Math.min(
          currentPage * limit,
          totalProducts
        )}</span>
        of <span class="font-medium">${totalProducts}</span> results
      </p>

      <nav class="relative z-0 inline-flex rounded-md shadow-sm -space-x-px" aria-label="Pagination">
        <button id="prevPage" class="relative inline-flex items-center px-2 py-2 rounded-l-md border border-gray-300 bg-white text-sm font-medium text-gray-500 hover:bg-gray-50" ${
          currentPage === 1 ? "disabled" : ""
        }>
          <i class="ri-arrow-left-s-line"></i>
        </button>

        ${Array.from({ length: totalPages }, (_, i) => {
          const page = i + 1;
          const activeClass =
            page === currentPage ? "font-bold bg-gray-200" : "";
          if (totalPages > 12) {
            if (
              page <= 3 ||
              page > totalPages - 3 ||
              Math.abs(page - currentPage) <= 1
            ) {
              return `<button class="page-btn relative inline-flex items-center px-4 py-2 border border-gray-300 bg-white text-sm font-medium text-gray-700 hover:bg-gray-50 ${activeClass}" data-page="${page}">${page}</button>`;
            } else if (page === 4 && currentPage > 5) {
              return `<span class="px-2 py-2">...</span>`;
            } else if (
              page === totalPages - 3 &&
              currentPage < totalPages - 4
            ) {
              return `<span class="px-2 py-2">...</span>`;
            } else {
              return "";
            }
          } else {
            return `<button class="page-btn relative inline-flex items-center px-4 py-2 border border-gray-300 bg-white text-sm font-medium text-gray-700 hover:bg-gray-50 ${activeClass}" data-page="${page}">${page}</button>`;
          }
        }).join("")}

        <button id="nextPage" class="relative inline-flex items-center px-2 py-2 rounded-r-md border border-gray-300 bg-white text-sm font-medium text-gray-500 hover:bg-gray-50" ${
          currentPage === totalPages ? "disabled" : ""
        }>
          <i class="ri-arrow-right-s-line"></i>
        </button>
      </nav>
    </div>
  `;

  const prevBtn = document.getElementById("prevPage");
  const nextBtn = document.getElementById("nextPage");

  if (prevBtn) {
    prevBtn.addEventListener("click", () => {
      if (currentPage > 1) {
        currentPage = currentPage - 1;
        fetchProducts(currentPage, activeFilter);
      }
    });
  }
  if (nextBtn) {
    nextBtn.addEventListener("click", () => {
      if (currentPage < totalPages) {
        currentPage = currentPage + 1;
        fetchProducts(currentPage, activeFilter);
      }
    });
  }

  document.querySelectorAll(".page-btn").forEach((btn) => {
    btn.addEventListener("click", (e) => {
      const selectedPage = Number(e.currentTarget.dataset.page);
      if (!Number.isNaN(selectedPage) && selectedPage !== currentPage) {
        currentPage = selectedPage;
        fetchProducts(selectedPage, activeFilter);
      }
    });
  });
}

function updateActiveFilter(selectedFilter) {
  filterButtons.forEach((btn) => {
    if (btn.dataset.filter === selectedFilter) {
      btn.classList.add("bg-gray-100", "text-gray-900");
      btn.classList.remove("text-gray-500");
    } else {
      btn.classList.remove("bg-gray-100", "text-gray-900");
      btn.classList.add("text-gray-500");
    }
  });
}

// Event listener for filter buttons
filterButtons.forEach((button) => {
  button.addEventListener("click", () => {
    const selectedFilter = button.dataset.filter;
    if (selectedFilter !== activeFilter) {
      activeFilter = selectedFilter;
      currentPage = 1;
      updateActiveFilter(activeFilter);
      fetchProducts(1, activeFilter);
    }
  });
});

// Export button handler (kept from your original)
const exportBtn = document.getElementById("export-btn");
if (exportBtn) {
  exportBtn.addEventListener("click", async () => {
    const spinner = document.createElement("span");
    spinner.classList.add("spinner", "ml-2");
    spinner.innerHTML = `<i class="ri-loader-2-line animate-spin"></i>`;

    exportBtn.disabled = true;
    exportBtn.appendChild(spinner);

    try {
      const token = localStorage.getItem("token");
      const response = await fetch(
        `https://afrimart-backend-2lrr.onrender.com/api/v1/product-spread/export?filter=${activeFilter}`,
        { headers: { Authorization: `Bearer ${token}` } }
      );
      const result = await response.json();
      exportBtn.removeChild(spinner);
      exportBtn.disabled = false;

      if (response.ok) {
        Swal.fire({
          icon: "success",
          title: "Export Successful",
          html: `Your product export has been completed successfully. Please <a href="${result.spreadsheetUrl}" target="_blank">click here</a> to view the spreadsheet.`,
          timer: 5000,
          timerProgressBar: true,
          showConfirmButton: false,
        });
      } else {
        Swal.fire({
          icon: "error",
          title: "Export Failed",
          text: "Error exporting products: " + result.message,
        });
      }
    } catch (err) {
      if (exportBtn.contains(document.querySelector(".spinner"))) {
        try {
          exportBtn.removeChild(document.querySelector(".spinner"));
        } catch (e) {}
      }
      exportBtn.disabled = false;
      console.error("Network error:", err);
      Swal.fire({
        icon: "error",
        title: "Network Error",
        text: "Network error exporting products",
      });
    }
  });
}

updateActiveFilter(activeFilter);
fetchProducts();
