const contract_address = "0x5FbDB2315678afecb367f032d93F642f64180aa3";

let web3;
let contract;
let current_account;
let activeAuthorFilter = null;

const $ = (id) => document.getElementById(id);

window.addEventListener("DOMContentLoaded", () => {
    $("connection_btn").addEventListener("click", connectWallet);
    $("makePost_btn").addEventListener("click", makePost);
    $("showMyPosts_btn").addEventListener("click", showMyPosts);
    $("showAllPosts_btn").addEventListener("click", clearFilterAndRender);
    $("applyFilter_btn").addEventListener("click", applyAuthorFilter);
    $("clearFilter_btn").addEventListener("click", clearFilterAndRender);

    if (!window.ethereum) {
        alert("Install WEB3 provider");
        return;
    }

    web3 = new Web3(window.ethereum);
    contract = new web3.eth.Contract(abi, contract_address);

    subscribeToContractEvents();

    window.ethereum.on("accountsChanged", (accounts) => {
        if (accounts.length > 0) {
            current_account = accounts[0];
            enterToDapp();
            renderPosts();
        }
    });
});

const subscribeToContractEvents = () => {
    contract.events.PostCreated({ fromBlock: "latest" })
        .on("data", () => renderPosts())
        .on("error", (error) => console.error("PostCreated subscribe error:", error));

    contract.events.PostDeleted({ fromBlock: "latest" })
        .on("data", () => renderPosts())
        .on("error", (error) => console.error("PostDeleted subscribe error:", error));

    contract.events.PostLikeToggled({ fromBlock: "latest" })
        .on("data", () => renderPosts())
        .on("error", (error) => console.error("PostLikeToggled subscribe error:", error));

    contract.events.PostsCleared({ fromBlock: "latest" })
        .on("data", () => renderPosts())
        .on("error", (error) => console.error("PostsCleared subscribe error:", error));
}

const connectWallet = async (e) => {
    try {
        const accounts = await window.ethereum.request({ method: "eth_requestAccounts" });
        current_account = accounts[0];
        e.target.hidden = true;
        enterToDapp();
        renderPosts();
    } catch (error) {
        setStatus("Помилка підключення гаманця.");
        console.error(error);
    }
}

const enterToDapp = () => {
    const account_lbl = $("account_lbl");
    account_lbl.hidden = false;
    account_lbl.textContent = `Поточний акаунт: ${current_account}`;
    $("dapp").hidden = false;
}

const makePost = async () => {
    try {
        const postText = $("post_text");
        const message = postText.value.trim();
        if (!message) {
            setStatus("Повідомлення не може бути пустим.");
            return;
        }

        setStatus("Публікація поста...");
        await contract.methods.create_post(message).send({ from: current_account });
        postText.value = "";
        setStatus("Пост успішно створено.");
    } catch (error) {
        console.error("Create error:", error);
        setStatus("Не вдалося створити пост.");
    }
}

const deletePost = async (postId) => {
    try {
        setStatus("Видалення поста...");
        await contract.methods.delete_post(postId).send({ from: current_account });
        setStatus("Пост видалено.");
    } catch (error) {
        console.error("Delete error:", error);
        setStatus("Не вдалося видалити пост. Видаляти може тільки автор.");
    }
}

const toggleLike = async (postId) => {
    try {
        setStatus("Оновлення лайка...");
        await contract.methods.toggle_like(postId).send({ from: current_account });
        setStatus("Лайк оновлено.");
    } catch (error) {
        console.error("Like error:", error);
        setStatus("Не вдалося оновити лайк.");
    }
}

const showMyPosts = async () => {
    if (!current_account) return;
    activeAuthorFilter = current_account;
    $("author_filter").value = current_account;
    await renderPosts();
}

const applyAuthorFilter = async () => {
    const input = $("author_filter").value.trim();
    if (!input) {
        setStatus("Введи адресу автора.");
        return;
    }

    if (!web3.utils.isAddress(input)) {
        setStatus("Некоректна адреса автора.");
        return;
    }

    activeAuthorFilter = input;
    await renderPosts();
}

const clearFilterAndRender = async () => {
    activeAuthorFilter = null;
    $("author_filter").value = "";
    await renderPosts();
}

const getPosts = async () => {
    if (activeAuthorFilter) {
        return await contract.methods.get_posts_by_author(activeAuthorFilter).call();
    }
    return await contract.methods.get_posts().call();
}

const renderPosts = async () => {
    try {
        const posts = await getPosts();
        const sortedPosts = [...posts].sort((a, b) => Number(b.created_at) - Number(a.created_at));
        const container = $("posts_container");
        const counter = $("posts_counter");

        counter.textContent = `${sortedPosts.length} постів`;
        container.innerHTML = "";

        if (!sortedPosts.length) {
            container.innerHTML = `<div class="empty">Постів поки немає.</div>`;
            return;
        }

        const likeViewer = current_account || "0x0000000000000000000000000000000000000000";
        const likedFlags = await Promise.all(
            sortedPosts.map(post => contract.methods.is_post_liked_by(post.id, likeViewer).call())
        );

        sortedPosts.forEach((post, index) => {
            const isAuthor = current_account && post.author.toLowerCase() === current_account.toLowerCase();
            const likedByUser = likedFlags[index];

            const card = document.createElement("div");
            card.className = "card post-card";
            card.innerHTML = `
                <p class="post-message">${escapeHtml(post.message)}</p>
                <div class="meta">
                    <div><strong>ID:</strong> ${post.id}</div>
                    <div><strong>Автор:</strong> ${post.author}</div>
                    <div><strong>Дата:</strong> ${formatDate(post.created_at)}</div>
                    <div><strong>Лайки:</strong> ${post.likeCount}</div>
                </div>
                <div class="post-actions">
                    <button class="btn btn-like ${likedByUser ? "active" : ""}" data-like-id="${post.id}">
                        ${likedByUser ? "Прибрати лайк" : "Лайк"}
                    </button>
                    ${isAuthor ? `<button class="btn btn-danger" data-delete-id="${post.id}">Видалити</button>` : ""}
                </div>
            `;
            container.appendChild(card);
        });

        container.querySelectorAll("[data-like-id]").forEach((button) => {
            button.addEventListener("click", () => toggleLike(button.dataset.likeId));
        });

        container.querySelectorAll("[data-delete-id]").forEach((button) => {
            button.addEventListener("click", () => deletePost(button.dataset.deleteId));
        });
    } catch (error) {
        console.error("Render error:", error);
        setStatus("Не вдалося отримати список постів.");
    }
}

const formatDate = (unixSeconds) => {
    return new Date(Number(unixSeconds) * 1000).toLocaleString();
}

const setStatus = (message) => {
    $("status").textContent = message;
}

const escapeHtml = (text) => {
    const div = document.createElement("div");
    div.textContent = text;
    return div.innerHTML;
}
