const valorInput = document.getElementById("valor");
const entradaInput = document.getElementById("entrada");
const rendaInput = document.getElementById("renda");
const limiteInput = document.getElementById("limite");
const prazoMaximoInput = document.getElementById("prazoMaximo");
const tipoPeriodoSelect = document.getElementById("tipoPeriodo");
const tipoTaxaSelect = document.getElementById("tipoTaxa");
const botaoCalcular = document.getElementById("calcular");
const containerResultados = document.getElementById("resultados"); 
const taxaInput = document.getElementById("taxa");
const statusSelic = document.getElementById("status-selic");

let taxaAnualGlobal = 14.00; // Fallback estável atualizado para 2026 caso a API falhe

function formatarMoeda(numero) {
    return new Intl.NumberFormat("pt-BR", {
        style: "currency",
        currency: "BRL"
    }).format(numero);
}

function limparEConverter(valorTexto) {
    if (!valorTexto) return 0;
    let texto = String(valorTexto).trim();
    texto = texto.replace(/R\$\s?/g, "");
    
    if (texto.includes(",") && texto.includes(".")) {
        texto = texto.replace(/\./g, "").replace(",", ".");
    } else if (texto.includes(",")) {
        texto = texto.replace(",", ".");
    }
    
    const num = parseFloat(texto);
    return isNaN(num) ? 0 : num;
}

// ========================================
// CONEXÃO COM A API DO BANCO CENTRAL
// ========================================
async function carregarTaxaBancoCentral() {
    const urlBacen = "https://bcb.gov.br";
    const controller = new AbortController();
    const idTimeout = setTimeout(() => controller.abort(), 2500); 

    try {
        const resposta = await fetch(urlBacen, { signal: controller.signal });
        clearTimeout(idTimeout);

        if (!resposta.ok) throw new Error();
        const dados = await resposta.json();
        
        if (dados && dados.length > 0 && dados.valor) {
            const taxaBacen = parseFloat(dados.valor);
            if (!isNaN(taxaBacen) && taxaBacen > 0) {
                taxaAnualGlobal = taxaBacen;
                atualizarCampoTaxa();
                statusSelic.innerText = `✅ Taxa SELIC Meta obtida via Banco Central.`;
                statusSelic.style.color = "#28a745";
                botaoCalcular.classList.add("ativo");
                return;
            }
        }
        throw new Error();
    } catch (e) {
        clearTimeout(idTimeout);
        atualizarCampoTaxa();
        statusSelic.innerText = `⚠️ Banco Central instável. Aplicada taxa padrão de mercado: ${taxaAnualGlobal.toFixed(2)}% a.a.`;
        statusSelic.style.color = "#cf2222";
        botaoCalcular.classList.add("ativo");
    }
}

// Controla o valor exibido com base no select de tipo de taxa
function atualizarCampoTaxa() {
    if (tipoTaxaSelect.value === "anual") {
        taxaInput.value = taxaAnualGlobal.toFixed(2).replace(".", ",");
    } else {
        // Converte taxa proporcional nominal mensal (Anual / 12)
        const taxaMensal = taxaAnualGlobal / 12;
        taxaInput.value = taxaMensal.toFixed(4).replace(".", ",");
    }
}

// Ouve mudanças no tipo de taxa para converter em tempo real
tipoTaxaSelect.addEventListener("change", atualizarCampoTaxa);

carregarTaxaBancoCentral();

// ========================================
// FLUXO PRINCIPAL DE CALCULO
// ========================================
botaoCalcular.addEventListener("click", () => {
    if (!botaoCalcular.classList.contains("ativo")) return;

    const valorImovel = limparEConverter(valorInput.value);
    const valorEntrada = limparEConverter(entradaInput.value);
    const rendaMensal = limparEConverter(rendaInput.value);
    const prazoDigitado = parseInt(prazoMaximoInput.value, 10) || 0;
    const percLimiteRenda = parseFloat(limiteInput.value) || 30;
    const tipoPeriodo = tipoPeriodoSelect.value;
    const tipoTaxa = tipoTaxaSelect.value;

    const valorFinanciado = valorImovel - valorEntrada;

    // Normaliza o prazo para meses
    let prazoMeses = prazoDigitado;
    if (tipoPeriodo === "anos") {
        prazoMeses = prazoDigitado * 12;
    }

    if (prazoMeses <= 0 || prazoMeses > 600 || isNaN(prazoMeses)) {
        alert("Insira um período válido (Máximo de 600 meses ou 50 anos).");
        return;
    }
    if (valorFinanciado <= 0) {
        alert("O valor líquido financiado deve ser maior que zero. Revise o valor e a entrada.");
        return;
    }

    // Calcula a taxa mensal em formato decimal dependendo da seleção do usuário
    let i = 0;
    if (tipoTaxa === "anual") {
        i = (taxaAnualGlobal / 12) / 100; // Divide juros anuais nominais por 12 meses
    } else {
        i = (taxaAnualGlobal / 12) / 100; // Mantém a taxa proporcional de juros calculada da base global
    }
    
    // GERAÇÃO SAC
    const tabelaSac = [];
    let saldoSac = valorFinanciado;
    const amortSac = valorFinanciado / prazoMeses;
    let totalJurosSac = 0;
    
    for (let m = 1; m <= prazoMeses; m++) {
        const juros = saldoSac * i;
        const prestacao = amortSac + juros;
        totalJurosSac += juros;
        saldoSac -= amortSac;
        tabelaSac.push({ mes: m, prestacao, amortizacao: amortSac, juros, saldoDevedor: Math.max(0, saldoSac) });
    }

    // GERAÇÃO PRICE
    const tabelaPrice = [];
    let saldoPrice = valorFinanciado;
    const pmtPrice = i === 0 ? (valorFinanciado / prazoMeses) : valorFinanciado * (i * Math.pow(1 + i, prazoMeses)) / (Math.pow(1 + i, prazoMeses) - 1);
    let totalJurosPrice = 0;

    for (let m = 1; m <= prazoMeses; m++) {
        const juros = saldoPrice * i;
        const amortizacao = pmtPrice - juros;
        totalJurosPrice += juros;
        saldoPrice -= amortizacao;
        tabelaPrice.push({ mes: m, prestacao: pmtPrice, amortizacao, juros, saldoDevedor: Math.max(0, saldoPrice) });
    }

    // IMPRESSÃO DOS RESULTADOS
    const limiteRendaMaximo = rendaMensal * (percLimiteRenda / 100);
    const economiaJuros = Math.abs(totalJurosPrice - totalJurosSac);
    const modeloMaisEconomico = totalJurosSac < totalJurosPrice ? "SAC" : "PRICE";
    
    let html = `
        <h2>Resultados para o Financiamento Líquido de ${formatarMoeda(valorFinanciado)}</h2>
        
        <div class="resumo-cards">
            <div class="card">
                <h3>Sistema PRICE</h3>
                <p><strong>Prestação Mensal Fixa:</strong> ${formatarMoeda(pmtPrice)}</p>
                <p><strong>Total Pago em Juros:</strong> <span style="color:#b91c1c; font-weight:bold;">${formatarMoeda(totalJurosPrice)}</span></p>
                <p><strong>Custo Total Final:</strong> ${formatarMoeda(valorFinanciado + totalJurosPrice)}</p>
            </div>
            <div class="card" style="border-top-color: #28a745;">
                <h3>Sistema SAC</h3>
                <p><strong>Primeira Parcela (Maior):</strong> ${formatarMoeda(tabelaSac.prestacao)}</p>
                <p><strong>Última Parcela (Menor):</strong> ${formatarMoeda(tabelaSac[tabelaSac.length - 1].prestacao)}</p>
                <p><strong>Total Pago em Juros:</strong> <span style="color:#28a745; font-weight:bold;">${formatarMoeda(totalJurosSac)}</span></p>
                <p><strong>Custo Total Final:</strong> ${formatarMoeda(valorFinanciado + totalJurosSac)}</p>
            </div>
        </div>

        <div style="background-color: #e3f2fd; padding: 15px; border-radius: 6px; border-left: 5px solid #0f2c59; margin-bottom: 25px;">
            <p style="margin:0; font-weight:bold; color:#0f2c59;">💡 Indicador de Economia Real: O sistema ${modeloMaisEconomico} garante uma redução de ${formatarMoeda(economiaJuros)} no custo total de juros deste financiamento.</p>
        </div>
    `;

    if (rendaMensal > 0) {
        if (pmtPrice > limiteRendaMaximo) {
            html += `<p style="color:#b91c1c; font-weight:bold; margin: 5px 0;">⚠️ Parcela da tabela PRICE ultrapassa o limite de comprometimento de renda (${formatarMoeda(limiteRendaMaximo)})</p>`;
        }
        if (tabelaSac.prestacao > limiteRendaMaximo) {
            html += `<p style="color:#b91c1c; font-weight:bold; margin: 5px 0;">⚠️ Parcela inicial do sistema SAC ultrapassa o limite de comprometimento de renda (${formatarMoeda(limiteRendaMaximo)})</p>`;
        }
    }

    // Tabelas detalhadas
    html += `<h2>Evolução Mensal (SAC)</h2><div class="tabela-wrapper"><table><thead><tr><th>Mês</th><th>Prestação</th><th>Amortização</th><th>Juros</th><th>Saldo Devedor</th></tr></thead><tbody>`;
    tabelaSac.forEach(p => {
        html += `<tr><td>${p.mes}</td><td>${formatarMoeda(p.prestacao)}</td><td>${formatarMoeda(p.amortizacao)}</td><td>${formatarMoeda(p.juros)}</td><td>${formatarMoeda(p.saldoDevedor)}</td></tr>`;
    });
    html += `</tbody></table></div>`;

    html += `<h2>Evolução Mensal (PRICE)</h2><div class="tabela-wrapper"><table><thead><tr><th>Mês</th><th>Prestação</th><th>Amortização</th><th>Juros</th><th>Saldo Devedor</th></tr></thead><tbody>`;
    tabelaPrice.forEach(p => {
        html += `<tr><td>${p.mes}</td><td>${formatarMoeda(p.prestacao)}</td><td>${formatarMoeda(p.amortizacao)}</td><td>${formatarMoeda(p.juros)}</td><td>${formatarMoeda(p.saldoDevedor)}</td></tr>`;
    });
    html += `</tbody></table></div>`;

    containerResultados.innerHTML = html;
});
