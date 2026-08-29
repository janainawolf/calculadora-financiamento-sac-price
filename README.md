# 💰 FinanciaFácil — Simulador SAC x PRICE

Simulador de financiamento desenvolvido com HTML, CSS e JavaScript, com apoio de Inteligência Artificial Generativa.

O projeto permite comparar os sistemas de amortização SAC e PRICE de forma simples e visual.

---

## 🎯 Objetivo

Criar uma ferramenta que ajude o usuário a entender:

- Quanto pode comprometer da sua renda;
- Qual parcela pode caber no orçamento;
- Qual prazo seria necessário;
- Diferença entre SAC e PRICE;
- Quanto seria pago em juros;
- Quanto seria pago no total.

---

## 🚀 Funcionalidades

### Dados informados pelo usuário

- Valor desejado;
- Renda mensal;
- Taxa de juros anual;
- Percentual máximo da renda;
- Prazo máximo.

### Cálculos

O sistema calcula automaticamente:

- Parcela máxima permitida pela renda;
- Prazo mínimo estimado no SAC;
- Prazo mínimo estimado no PRICE;
- Primeira parcela SAC;
- Última parcela SAC;
- Parcela PRICE;
- Total de juros;
- Total pago.

---

## 📊 SAC

No Sistema de Amortização Constante (SAC), a amortização é constante durante o financiamento.

As parcelas começam maiores e tendem a diminuir ao longo do tempo.

---

## 📈 PRICE

No sistema PRICE, as parcelas são calculadas para permanecer constantes durante o prazo.

No início do financiamento, uma parcela maior é composta por juros.

---

## 🧮 Regra dos 30%

O simulador utiliza como padrão:

```text
30% da renda mensal