
(() => {
  "use strict";

  const STORAGE_KEYS = { cart: "dakingo:cart", wishlist: "dakingo:wishlist" };
  const MAX_QTY = 20;

  const $ = (selector, root = document) => root.querySelector(selector);
  const $$ = (selector, root = document) => [
    ...root.querySelectorAll(selector),
  ];

  // ارقام فارسی و عربی را به انگلیسی و «ي/ك» عربی را به فارسی تبدیل می‌کند
  const normalize = (text) =>
    String(text)
      .replace(/[۰-۹]/g, (d) => "۰۱۲۳۴۵۶۷۸۹".indexOf(d))
      .replace(/[٠-٩]/g, (d) => "٠١٢٣٤٥٦٧٨٩".indexOf(d))
      .replace(/ي/g, "ی")
      .replace(/ك/g, "ک")
      .trim()
      .toLowerCase();

  const isNonEmptyString = (value) =>
    typeof value === "string" && value.trim() !== "";
  const isValidEmail = (value) =>
    /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(value.trim());
  const isValidPhone = (value) => /^09\d{9}$/.test(normalize(value));

  // داده‌ی localStorage قابل دستکاری است، پس قبل از استفاده بررسی می‌شود
  const isValidCartItem = (item) =>
    item !== null &&
    typeof item === "object" &&
    isNonEmptyString(item.id) &&
    isNonEmptyString(item.name) &&
    Number.isFinite(item.price) &&
    item.price > 0 &&
    Number.isInteger(item.qty) &&
    item.qty > 0 &&
    item.qty <= MAX_QTY;

  const storage = {
    readList(key, isValid) {
      try {
        const data = JSON.parse(localStorage.getItem(key));
        return Array.isArray(data) ? data.filter(isValid) : [];
      } catch {
        return [];
      }
    },
    write(key, value) {
      try {
        localStorage.setItem(key, JSON.stringify(value));
      } catch {
        // در حالت خصوصی یا پر بودن حافظه، سایت بدون ذخیره‌سازی کار می‌کند
      }
    },
  };

  const formatPrice = (value) => `${value.toLocaleString("fa-IR")} تومان`;

  // متن‌ها همیشه با textContent درج می‌شوند تا تزریق HTML ممکن نباشد
  const createElement = (tag, className, text) => {
    const element = document.createElement(tag);
    if (className) element.className = className;
    if (text !== undefined) element.textContent = text;
    return element;
  };

  const toast = createElement("div", "toast");
  toast.setAttribute("role", "status");
  let toastTimer;

  const showToast = (message) => {
    toast.textContent = message;
    toast.classList.add("is-visible");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toast.classList.remove("is-visible"), 2500);
  };

  function initCart() {
    const trigger = $(".cart-btn");
    if (!trigger) return;

    let items = storage.readList(STORAGE_KEYS.cart, isValidCartItem);

    const dialog = createElement("dialog", "cart-drawer");
    dialog.setAttribute("aria-label", "سبد خرید");

    const head = createElement("div", "cart-head");
    const closeButton = createElement("button", "cart-close", "✕");
    closeButton.setAttribute("aria-label", "بستن سبد خرید");
    head.append(createElement("h3", "", "سبد خرید"), closeButton);

    const list = createElement("ul", "cart-list");
    const total = createElement("p", "cart-total");
    dialog.append(head, list, total);
    document.body.append(dialog);

    const createQtyButton = (label, description, id, step) => {
      const button = createElement("button", "qty-btn", label);
      button.setAttribute("aria-label", description);
      button.dataset.id = id;
      button.dataset.step = step;
      return button;
    };

    const render = () => {
      const count = items.reduce((sum, item) => sum + item.qty, 0);
      const sum = items.reduce((acc, item) => acc + item.price * item.qty, 0);

      $(".cart-count").textContent = count.toLocaleString("fa-IR");
      total.textContent = `جمع کل: ${formatPrice(sum)}`;
      total.hidden = count === 0;

      const rows = items.map((item) => {
        const row = createElement("li", "cart-row");
        const info = createElement("div");
        info.append(
          createElement("strong", "", item.name),
          createElement("small", "", formatPrice(item.price)),
        );

        const controls = createElement("div", "cart-qty");
        controls.append(
          createQtyButton("+", `افزایش ${item.name}`, item.id, 1),
          createElement("span", "", item.qty.toLocaleString("fa-IR")),
          createQtyButton("−", `کاهش ${item.name}`, item.id, -1),
        );
        row.append(info, controls);
        return row;
      });

      list.replaceChildren(
        ...(rows.length
          ? rows
          : [
              createElement(
                "li",
                "cart-empty",
                "سبد خرید خالی است. از محبوب‌ترین‌ها شروع کنید.",
              ),
            ]),
      );
    };

    const changeQty = (id, step, product) => {
      let item = items.find((entry) => entry.id === id);
      if (!item) {
        if (!product) return false;
        item = { ...product, qty: 0 };
        items.push(item);
      }
      if (item.qty + step > MAX_QTY) {
        showToast(
          `حداکثر ${MAX_QTY.toLocaleString("fa-IR")} عدد از هر محصول قابل سفارش است.`,
        );
        return false;
      }
      item.qty += step;
      items = items.filter((entry) => entry.qty > 0);
      storage.write(STORAGE_KEYS.cart, items);
      render();
      return true;
    };

    $$(".product-card").forEach((card) => {
      const { id, name } = card.dataset;
      const price = Number(card.dataset.price);
      $(".add-cart", card).addEventListener("click", () => {
        if (!Number.isSafeInteger(price)) return;
        if (changeQty(id, 1, { id, name, price }))
          showToast(`${name} به سبد اضافه شد.`);
      });
    });

    list.addEventListener("click", ({ target }) => {
      const button = target.closest(".qty-btn");
      if (!button) return;
      const { id, step } = button.dataset;
      changeQty(id, Number(step));
      // بعد از رندر دوباره، فوکوس کیبورد حفظ می‌شود
      (
        list.querySelector(
          `[data-id="${CSS.escape(id)}"][data-step="${step}"]`,
        ) ?? closeButton
      ).focus();
    });

    trigger.addEventListener("click", () => dialog.showModal());
    closeButton.addEventListener("click", () => dialog.close());
    dialog.addEventListener("click", (event) => {
      if (event.target === dialog) dialog.close(); // کلیک روی پس‌زمینه
    });

    // همگام‌سازی بین چند تب باز
    window.addEventListener("storage", ({ key }) => {
      if (key !== STORAGE_KEYS.cart) return;
      items = storage.readList(STORAGE_KEYS.cart, isValidCartItem);
      render();
    });

    render();
  }

  function initCatalog() {
    const cards = $$(".product-card");
    const input = $(".header-search input");
    const filterButton = $(".wishlist-filter");

    // در صفحه‌های دیگر، Enter کاربر را به نتایج جستجو در صفحه اصلی می‌برد
    if (!cards.length) {
      input?.addEventListener("keydown", (event) => {
        if (
          event.key !== "Enter" ||
          event.isComposing ||
          !isNonEmptyString(input.value)
        )
          return;
        location.href = `index.html?q=${encodeURIComponent(input.value.trim())}#bestsellers`;
      });
      filterButton?.addEventListener("click", () => {
        location.href = "index.html?favorites=1#bestsellers";
      });
      return;
    }

    const params = new URLSearchParams(location.search);
    const wishlist = new Set(
      storage.readList(STORAGE_KEYS.wishlist, isNonEmptyString),
    );
    let onlyFavorites = params.get("favorites") === "1";
    const emptyMessage = createElement(
      "p",
      "empty-state",
      "محصولی پیدا نشد. عبارت دیگری را جستجو کنید یا فیلتر علاقه‌مندی‌ها را بردارید.",
    );
    $(".product-grid").after(emptyMessage);

    const applyFilters = () => {
      const query = normalize(input.value);
      let visible = 0;

      cards.forEach((card) => {
        const isMatch = normalize(card.dataset.name).includes(query);
        const isAllowed = !onlyFavorites || wishlist.has(card.dataset.id);
        card.hidden = !(isMatch && isAllowed);
        if (!card.hidden) visible += 1;
      });

      emptyMessage.hidden = visible > 0;
      filterButton.setAttribute("aria-pressed", String(onlyFavorites));
    };

    cards.forEach((card) => {
      const button = $(".wishlist-btn", card);
      const { id } = card.dataset;
      const sync = () => {
        const isFavorite = wishlist.has(id);
        button.classList.toggle("active", isFavorite);
        button.setAttribute("aria-pressed", String(isFavorite));
      };

      button.addEventListener("click", () => {
        if (!wishlist.delete(id)) wishlist.add(id);
        storage.write(STORAGE_KEYS.wishlist, [...wishlist]);
        sync();
        applyFilters();
      });
      sync();
    });

    input.addEventListener("input", applyFilters);
    input.addEventListener("keydown", (event) => {
      if (event.key === "Enter") $("#bestsellers").scrollIntoView();
    });
    filterButton.addEventListener("click", () => {
      onlyFavorites = !onlyFavorites;
      applyFilters();
      $("#bestsellers").scrollIntoView();
    });

    input.value = params.get("q") ?? "";
    applyFilters();
  }

  function initNewsletter() {
    $$(".newsletter-form").forEach((form) => {
      form.noValidate = true;
      form.addEventListener("submit", (event) => {
        event.preventDefault();
        const input = $("input", form);
        if (!isValidEmail(input.value)) {
          showToast("لطفاً یک ایمیل معتبر وارد کنید.");
          input.focus();
          return;
        }
        form.reset();
        showToast("ثبت‌نام شما انجام شد (نسخه‌ی نمایشی).");
      });
    });
  }

  function initApplyForm() {
    const form = $(".apply-form");
    if (!form) return;

    // هر قانون: آیا مقدار معتبر است؟ و پیام خطای آن
    const rules = {
      fname: [
        (value) => value.trim().length >= 3,
        "نام باید حداقل ۳ حرف باشد.",
      ],
      femail: [isValidEmail, "ایمیل را مانند name@example.com وارد کنید."],
      fphone: [
        (value) => value.trim() === "" || isValidPhone(value),
        "شماره باید ۱۱ رقم باشد و با ۰۹ شروع شود.",
      ],
    };

    const validate = (input) => {
      const [isValid, message] = rules[input.id];
      const isOk = isValid(input.value);
      const errorId = `${input.id}-error`;
      let error = document.getElementById(errorId);

      if (!error) {
        error = createElement("small", "field-error");
        error.id = errorId;
        input.after(error);
        input.setAttribute("aria-describedby", errorId);
      }
      error.textContent = isOk ? "" : message;
      input.setAttribute("aria-invalid", String(!isOk));
      return isOk;
    };

    const inputs = Object.keys(rules).map((id) => document.getElementById(id));
    inputs.forEach((input) => {
      input.addEventListener("input", () => {
        if (input.getAttribute("aria-invalid") === "true") validate(input);
      });
    });

    form.noValidate = true;
    form.addEventListener("submit", (event) => {
      event.preventDefault();
      const invalid = inputs.filter((input) => !validate(input));
      if (invalid.length) {
        invalid[0].focus();
        return;
      }
      form.reset();
      inputs.forEach((input) => input.removeAttribute("aria-invalid"));
      showToast(
        "فرم بررسی شد. این نسخه‌ی نمایشی است و اطلاعاتی ارسال نمی‌شود.",
      );
    });
  }

  function initMenu() {
    const toggle = $(".nav-toggle");
    const header = $(".site-header");
    if (!toggle || !header) return;

    const setOpen = (isOpen) => {
      header.classList.toggle("is-open", isOpen);
      toggle.setAttribute("aria-expanded", String(isOpen));
      toggle.setAttribute("aria-label", isOpen ? "بستن منو" : "باز کردن منو");
    };

    toggle.addEventListener("click", () =>
      setOpen(!header.classList.contains("is-open")),
    );
    $$(".main-nav a").forEach((link) =>
      link.addEventListener("click", () => setOpen(false)),
    );
    document.addEventListener("keydown", ({ key }) => {
      if (key === "Escape" && header.classList.contains("is-open")) {
        setOpen(false);
        toggle.focus();
      }
    });
    setOpen(false);
  }

  function initReveal() {
    const items = $$(".reveal");
    if (!("IntersectionObserver" in window)) {
      items.forEach((item) => item.classList.add("in"));
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        entries
          .filter((entry) => entry.isIntersecting)
          .forEach(({ target }) => {
            target.classList.add("in");
            observer.unobserve(target);
          });
      },
      { rootMargin: "0px 0px -60px 0px" },
    );

    items.forEach((item) => observer.observe(item));
  }

  // اسکریپت با defer بارگذاری می‌شود، پس DOM آماده است
  document.body.append(toast);
  [
    initMenu,
    initReveal,
    initCart,
    initCatalog,
    initNewsletter,
    initApplyForm,
  ].forEach((init) => init());
})();
