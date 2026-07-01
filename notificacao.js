// Pede permissão para enviar notificações
async function pedirPermissao() {
    const permissao = await Notification.requestPermission();

    if (permissao !== "granted") {
        alert("Você precisa permitir as notificações.");
    }
}

// Envia a notificação
function enviarNotificacao(nome, valor) {
    if (Notification.permission === "granted") {
        new Notification("💰 Simulação", {
            body: `${nome}, você recebeu uma simulação de PIX no valor de R$ ${valor}.`,
            icon: "./img.png"
        });
    }
}