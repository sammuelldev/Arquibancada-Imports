import {
  GoogleAuthProvider,
  onAuthStateChanged,
  signInWithPopup,
  signOut,
} from "firebase/auth";
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  onSnapshot,
  setDoc,
  updateDoc,
} from "firebase/firestore";
import {
  deleteObject,
  getDownloadURL,
  ref,
  uploadBytes,
} from "firebase/storage";
import { auth, db, storage } from "./firebase.js";

const MAX_PHOTO_SIZE = 10 * 1024 * 1024;
const ALLOWED_IMAGE_TYPES = new Set(["image/jpeg", "image/png", "image/webp"]);
const form = document.querySelector("#productForm");
const workspace = document.querySelector("#adminWorkspace");
const accessMessage = document.querySelector("#accessMessage");
const productsList = document.querySelector("#productsList");
const productCount = document.querySelector("#productCount");
const saveButton = document.querySelector("#saveButton");
const notice = document.querySelector("#notice");
const photoInputs = [...form.querySelectorAll('input[type="file"]')];

let editing = null;
let productsUnsubscribe = null;
let previewUrls = [];

function escapeHtml(value) {
  return String(value ?? "").replace(/[&<>"']/g, character => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
  })[character]);
}

function showNotice(message, type = "info") {
  notice.textContent = message;
  notice.className = `notice ${type}`;
  notice.hidden = false;
}

function clearNotice() {
  notice.hidden = true;
  notice.textContent = "";
}

function setBusy(busy, label = "Salvando…") {
  saveButton.disabled = busy;
  saveButton.textContent = busy ? label : (editing ? "Salvar alterações" : "Salvar produto");
}

function releasePreviews() {
  previewUrls.forEach(url => URL.revokeObjectURL(url));
  previewUrls = [];
}

function setPhotoPreview(index, source) {
  const image = document.querySelector(`[data-preview="${index}"]`);
  if (!source) {
    image.removeAttribute("src");
    image.hidden = true;
    return;
  }
  image.src = source;
  image.hidden = false;
}

photoInputs.forEach((input, index) => {
  input.addEventListener("change", () => {
    const file = input.files?.[0];
    if (!file) {
      setPhotoPreview(index, editing?.imgs?.[index] || "");
      return;
    }
    if (!ALLOWED_IMAGE_TYPES.has(file.type) || file.size > MAX_PHOTO_SIZE) {
      input.value = "";
      setPhotoPreview(index, editing?.imgs?.[index] || "");
      showNotice("Escolha uma foto JPG, PNG ou WebP de até 10 MB.", "error");
      return;
    }
    const oldUrl = input.dataset.previewUrl;
    if (oldUrl) URL.revokeObjectURL(oldUrl);
    const localUrl = URL.createObjectURL(file);
    input.dataset.previewUrl = localUrl;
    previewUrls.push(localUrl);
    setPhotoPreview(index, localUrl);
    clearNotice();
  });
});

form.elements.liga.addEventListener("change", () => {
  const showCompetition = form.elements.liga.value === "outros";
  document.querySelector("#competitionField").hidden = !showCompetition;
  form.elements.competicao.required = showCompetition;
});

document.querySelector("#signInButton").addEventListener("click", async () => {
  clearNotice();
  try {
    await signInWithPopup(auth, new GoogleAuthProvider());
  } catch (error) {
    showNotice(`Não foi possível entrar: ${error.message}`, "error");
  }
});

document.querySelector("#signOutButton").addEventListener("click", async () => {
  await signOut(auth);
});

function renderProducts(products) {
  productCount.textContent = `${products.length} produto${products.length === 1 ? "" : "s"}`;
  if (!products.length) {
    productsList.innerHTML = '<p class="empty-list">Nenhum produto cadastrado no Firestore.</p>';
    return;
  }

  productsList.innerHTML = products.map(product => {
    const data = product.data;
    const image = Array.isArray(data.imgs) ? data.imgs[0] : data.img;
    const seasonVersion = [data.temporada, data.versao].filter(Boolean).join(" · ");
    const category = data.competicao || data.liga || "";
    return `
      <article class="product-row">
        <img src="${escapeHtml(image || "./img/product-placeholder.svg")}" alt="" loading="lazy">
        <div class="product-row-info">
          <strong>${escapeHtml(data.time)} — ${escapeHtml(data.nome)}</strong>
          <span>${escapeHtml(seasonVersion)} · ${escapeHtml(category)} · R$ ${Number(data.preco || 0).toFixed(2)}</span>
        </div>
        <div class="product-row-actions">
          <button type="button" data-action="edit" data-id="${escapeHtml(product.id)}">Editar</button>
          <button type="button" data-action="delete" data-id="${escapeHtml(product.id)}">Excluir</button>
        </div>
      </article>`;
  }).join("");
}

function watchProducts() {
  productsUnsubscribe?.();
  productsUnsubscribe = onSnapshot(collection(db, "produtos"), snapshot => {
    const products = snapshot.docs.map(product => ({ id: product.id, data: product.data() }));
    products.sort((a, b) => String(a.data.time || "").localeCompare(String(b.data.time || ""), "pt-BR"));
    renderProducts(products);
  }, error => {
    showNotice(`Não foi possível ler o catálogo: ${error.message}`, "error");
    productsList.innerHTML = '<p class="empty-list">A leitura do catálogo foi recusada pelas regras atuais do Firestore.</p>';
  });
}

onAuthStateChanged(auth, async user => {
  productsUnsubscribe?.();
  productsUnsubscribe = null;
  workspace.hidden = true;
  document.querySelector("#signInButton").hidden = Boolean(user);
  document.querySelector("#signOutButton").hidden = !user;
  clearNotice();

  if (!user) {
    accessMessage.innerHTML = '<h2>Acesso de vendedor</h2><p>Entre com uma conta Google autorizada para gerenciar os produtos do catálogo.</p>';
    return;
  }

  accessMessage.innerHTML = `<h2>Verificando acesso</h2><p>Conta: ${escapeHtml(user.email || "Google")}</p>`;
  try {
    const permission = await getDoc(doc(db, "catalogAdmins", user.uid));
    if (!permission.exists()) {
      accessMessage.innerHTML = `<h2>Conta sem autorização</h2><p>${escapeHtml(user.email || "Esta conta")} não está na lista de vendedores autorizados. Um responsável precisa cadastrar o UID <code>${escapeHtml(user.uid)}</code> em <code>catalogAdmins</code> no Firebase Console.</p>`;
      return;
    }

    accessMessage.innerHTML = `<h2>Vendedor autorizado</h2><p>Conectado como ${escapeHtml(user.email || "conta Google")}.</p>`;
    workspace.hidden = false;
    watchProducts();
  } catch (error) {
    accessMessage.innerHTML = `<h2>Não foi possível confirmar o acesso</h2><p>${escapeHtml(error.message)}. Verifique as regras do Firestore e tente novamente.</p>`;
  }
});

function beginEdit(product) {
  editing = product;
  clearNotice();
  form.elements.nome.value = product.data.nome || "";
  form.elements.time.value = product.data.time || "";
  form.elements.liga.value = product.data.liga || "";
  form.elements.competicao.value = product.data.competicao || "";
  form.elements.competicao.required = product.data.liga === "outros";
  document.querySelector("#competitionField").hidden = product.data.liga !== "outros";
  form.elements.temporada.value = product.data.temporada || "";
  form.elements.versao.value = product.data.versao || "";
  form.elements.fabricante.value = product.data.fabricante || "";
  form.elements.preco.value = product.data.preco ?? "";
  form.elements.disponibilidade.value = product.data.disponibilidade || "";

  const images = Array.isArray(product.data.imgs) ? product.data.imgs : [];
  photoInputs.forEach((input, index) => {
    input.value = "";
    input.required = false;
    setPhotoPreview(index, images[index] || "");
  });

  document.querySelector("#formTitle").textContent = "Editar produto";
  document.querySelector("#cancelEditButton").hidden = false;
  saveButton.textContent = "Salvar alterações";
  document.querySelector("#formTitle").scrollIntoView({ behavior: "smooth", block: "center" });
}

function resetForm() {
  releasePreviews();
  editing = null;
  form.reset();
  document.querySelector("#competitionField").hidden = true;
  form.elements.competicao.required = false;
  photoInputs.forEach((input, index) => {
    input.required = true;
    delete input.dataset.previewUrl;
    setPhotoPreview(index, "");
  });
  document.querySelector("#formTitle").textContent = "Novo produto";
  document.querySelector("#cancelEditButton").hidden = true;
  saveButton.textContent = "Salvar produto";
}

document.querySelector("#cancelEditButton").addEventListener("click", () => {
  resetForm();
  clearNotice();
});

productsList.addEventListener("click", async event => {
  const button = event.target.closest("button[data-action]");
  if (!button) return;
  const productRef = doc(db, "produtos", button.dataset.id);

  if (button.dataset.action === "edit") {
    try {
      const snapshot = await getDoc(productRef);
      if (snapshot.exists()) beginEdit({ id: snapshot.id, data: snapshot.data() });
    } catch (error) {
      showNotice(`Não foi possível abrir o produto: ${error.message}`, "error");
    }
    return;
  }

  const productName = button.closest(".product-row")?.querySelector("strong")?.textContent || "este produto";
  if (!window.confirm(`Excluir ${productName}? Essa ação não pode ser desfeita.`)) return;
  try {
    const snapshot = await getDoc(productRef);
    const paths = snapshot.exists() && Array.isArray(snapshot.data().imagePaths) ? snapshot.data().imagePaths : [];
    await deleteDoc(productRef);
    const deletedImages = await Promise.allSettled(paths.map(path => deleteObject(ref(storage, path))));
    const failedDeletes = deletedImages.filter(result => result.status === "rejected").length;
    showNotice(failedDeletes
      ? `Produto excluído. Não foi possível remover ${failedDeletes} fotografia(s) do Storage.`
      : "Produto e fotografias excluídos.", failedDeletes ? "info" : "success");
    if (editing?.id === button.dataset.id) resetForm();
  } catch (error) {
    showNotice(`Não foi possível excluir o produto: ${error.message}`, "error");
  }
});

function collectProductData() {
  const data = new FormData(form);
  return {
    nome: String(data.get("nome") || "").trim(),
    time: String(data.get("time") || "").trim(),
    liga: String(data.get("liga") || ""),
    competicao: String(data.get("competicao") || "").trim(),
    temporada: String(data.get("temporada") || "").trim(),
    versao: String(data.get("versao") || "").trim(),
    fabricante: String(data.get("fabricante") || "").trim(),
    preco: Number(data.get("preco")),
    disponibilidade: String(data.get("disponibilidade") || ""),
  };
}

async function uploadPhoto(file, productId, index) {
  const extension = file.type === "image/jpeg" ? "jpg" : file.type === "image/png" ? "png" : "webp";
  const path = `produtos/${productId}/${index + 1}_${crypto.randomUUID()}.${extension}`;
  const imageRef = ref(storage, path);
  await uploadBytes(imageRef, file, { contentType: file.type });
  try {
    return { path, url: await getDownloadURL(imageRef) };
  } catch (error) {
    await deleteObject(imageRef).catch(() => {});
    throw error;
  }
}

form.addEventListener("submit", async event => {
  event.preventDefault();
  clearNotice();
  if (!form.reportValidity()) return;

  const product = collectProductData();
  const files = photoInputs.map(input => input.files?.[0] || null);
  if (product.liga === "outros" && !product.competicao) {
    showNotice("Informe manualmente a liga ou competição para a categoria Outros.", "error");
    form.elements.competicao.focus();
    return;
  }
  if (!Number.isFinite(product.preco) || product.preco <= 0) {
    showNotice("Informe manualmente um preço maior que zero.", "error");
    form.elements.preco.focus();
    return;
  }
  for (let index = 0; index < files.length; index += 1) {
    const file = files[index];
    if (!file && !editing) {
      showNotice(`Selecione a fotografia ${index + 1}.`, "error");
      photoInputs[index].focus();
      return;
    }
    if (file && (!ALLOWED_IMAGE_TYPES.has(file.type) || file.size > MAX_PHOTO_SIZE)) {
      showNotice(`A fotografia ${index + 1} deve ser JPG, PNG ou WebP e ter até 10 MB.`, "error");
      return;
    }
  }

  const newPaths = [];
  const oldPaths = editing?.data.imagePaths || [];
  setBusy(true);
  try {
    const target = editing ? doc(db, "produtos", editing.id) : doc(collection(db, "produtos"));
    const imageUrls = [...(editing?.data.imgs || [])];
    const imagePaths = [...oldPaths];

    for (let index = 0; index < 4; index += 1) {
      if (files[index]) {
        const uploaded = await uploadPhoto(files[index], target.id, index);
        imageUrls[index] = uploaded.url;
        imagePaths[index] = uploaded.path;
        newPaths.push(uploaded.path);
      }
      if (!imageUrls[index] || !imagePaths[index]) {
        throw new Error(`A fotografia ${index + 1} não está cadastrada. Selecione um arquivo para essa posição.`);
      }
    }

    const record = { ...product, img: imageUrls[0], imgs: imageUrls, imagePaths };
    if (editing) await updateDoc(target, record);
    else await setDoc(target, record);

    const replacedPaths = oldPaths.filter(path => !imagePaths.includes(path));
    const cleanup = await Promise.allSettled(replacedPaths.map(path => deleteObject(ref(storage, path))));
    const cleanupFailures = cleanup.filter(result => result.status === "rejected").length;
    resetForm();
    showNotice(cleanupFailures
      ? `Produto salvo. ${cleanupFailures} fotografia(s) substituída(s) não puderam ser removidas do Storage.`
      : (editing ? "Alterações salvas no Firebase." : "Produto cadastrado no Firebase e publicado na loja."), cleanupFailures ? "info" : "success");
  } catch (error) {
    await Promise.allSettled(newPaths.map(path => deleteObject(ref(storage, path))));
    showNotice(`Não foi possível salvar o produto: ${error.message}`, "error");
  } finally {
    setBusy(false);
  }
});
