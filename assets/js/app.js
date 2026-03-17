(() => {
  const elements = {
    year: document.getElementById("currentYear"),
    startDate: document.getElementById("startDate"),
    endDate: document.getElementById("endDate"),
    channel: document.getElementById("channelFilter"),
    category: document.getElementById("categoryFilter"),
    clearButton: document.getElementById("clearFiltersBtn"),
    kpiRevenue: document.getElementById("kpiRevenue"),
    kpiOrders: document.getElementById("kpiOrders"),
    kpiAverage: document.getElementById("kpiAverage"),
    tableBody: document.getElementById("recentSalesBody"),
    chartCanvas: document.getElementById("salesChart"),
  };

  const currency = new Intl.NumberFormat("pt-BR", {
    style: "currency",
    currency: "BRL",
  });
  const dateFormatter = new Intl.DateTimeFormat("pt-BR");
  const monthShortNames = ["Jan", "Fev", "Mar", "Abr", "Mai", "Jun", "Jul", "Ago", "Set", "Out", "Nov", "Dez"];

  let sales = [];
  let minDate = "";
  let maxDate = "";
  let salesChart = null;

  function setCurrentYear() {
    if (elements.year) {
      elements.year.textContent = String(new Date().getFullYear());
    }
  }

  function addFilterOptions(selectElement, values) {
    values.forEach((value) => {
      const option = document.createElement("option");
      option.value = value;
      option.textContent = value;
      selectElement.append(option);
    });
  }

  function setupFilters() {
    const channels = [...new Set(sales.map((item) => item.channel))].sort((a, b) =>
      a.localeCompare(b, "pt-BR")
    );
    const categories = [...new Set(sales.map((item) => item.category))].sort((a, b) =>
      a.localeCompare(b, "pt-BR")
    );

    addFilterOptions(elements.channel, channels);
    addFilterOptions(elements.category, categories);

    minDate = sales[0].date;
    maxDate = sales[sales.length - 1].date;

    elements.startDate.min = minDate;
    elements.startDate.max = maxDate;
    elements.endDate.min = minDate;
    elements.endDate.max = maxDate;

    elements.startDate.value = minDate;
    elements.endDate.value = maxDate;
  }

  function updateKpis(filteredSales) {
    const orders = filteredSales.length;
    const revenue = filteredSales.reduce((total, item) => total + item.amount, 0);
    const average = orders > 0 ? revenue / orders : 0;

    elements.kpiRevenue.textContent = currency.format(revenue);
    elements.kpiOrders.textContent = String(orders);
    elements.kpiAverage.textContent = currency.format(average);
  }

  function renderTable(filteredSales) {
    if (!filteredSales.length) {
      elements.tableBody.innerHTML = `
        <tr>
          <td colspan="5" class="table-empty">Nenhuma venda para os filtros selecionados.</td>
        </tr>
      `;
      return;
    }

    const recentSales = [...filteredSales]
      .sort((a, b) => b.date.localeCompare(a.date))
      .slice(0, 8);

    elements.tableBody.innerHTML = recentSales
      .map(
        (item) => `
          <tr>
            <td>${dateFormatter.format(new Date(`${item.date}T00:00:00`))}</td>
            <td>${item.customer}</td>
            <td>${item.channel}</td>
            <td>${item.category}</td>
            <td>${currency.format(item.amount)}</td>
          </tr>
        `
      )
      .join("");
  }

  function buildMonthlySeries(filteredSales) {
    const totalsByMonth = new Map();

    filteredSales.forEach((item) => {
      const [year, month] = item.date.split("-");
      const key = `${year}-${month}`;
      totalsByMonth.set(key, (totalsByMonth.get(key) || 0) + item.amount);
    });

    const sortedEntries = [...totalsByMonth.entries()].sort((a, b) => a[0].localeCompare(b[0]));

    if (!sortedEntries.length) {
      return {
        labels: ["Sem dados"],
        values: [0],
      };
    }

    return {
      labels: sortedEntries.map(([key]) => {
        const [year, month] = key.split("-");
        return `${monthShortNames[Number(month) - 1]}/${year.slice(-2)}`;
      }),
      values: sortedEntries.map(([, total]) => Number(total.toFixed(2))),
    };
  }

  function createChart(labels, values) {
    if (!elements.chartCanvas || !window.Chart) {
      return;
    }

    salesChart = new window.Chart(elements.chartCanvas, {
      type: "line",
      data: {
        labels,
        datasets: [
          {
            label: "Faturamento",
            data: values,
            borderColor: "#0e88a0",
            backgroundColor: "rgba(14, 136, 160, 0.18)",
            borderWidth: 3,
            fill: true,
            tension: 0.28,
            pointRadius: 3,
            pointHoverRadius: 5,
          },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: true,
        aspectRatio: 1.8,
        plugins: {
          legend: {
            display: false,
          },
          tooltip: {
            callbacks: {
              label(context) {
                const value = context.parsed.y || 0;
                return `Faturamento: ${currency.format(value)}`;
              },
            },
          },
        },
        scales: {
          x: {
            grid: {
              display: false,
            },
          },
          y: {
            beginAtZero: true,
            ticks: {
              callback(value) {
                return currency.format(Number(value) || 0);
              },
            },
          },
        },
      },
    });
  }

  function updateChart(filteredSales) {
    const { labels, values } = buildMonthlySeries(filteredSales);

    if (!salesChart) {
      createChart(labels, values);
      return;
    }

    salesChart.data.labels = labels;
    salesChart.data.datasets[0].data = values;
    salesChart.update();
  }

  function normalizeDateRange(startDate, endDate) {
    if (startDate <= endDate) {
      return { startDate, endDate };
    }

    return { startDate: endDate, endDate: startDate };
  }

  function applyFilters() {
    const currentStart = elements.startDate.value || minDate;
    const currentEnd = elements.endDate.value || maxDate;
    const dateRange = normalizeDateRange(currentStart, currentEnd);
    const channel = elements.channel.value;
    const category = elements.category.value;

    const filteredSales = sales.filter((item) => {
      const matchesDate = item.date >= dateRange.startDate && item.date <= dateRange.endDate;
      const matchesChannel = channel === "all" || item.channel === channel;
      const matchesCategory = category === "all" || item.category === category;

      return matchesDate && matchesChannel && matchesCategory;
    });

    updateKpis(filteredSales);
    renderTable(filteredSales);
    updateChart(filteredSales);
  }

  function resetFilters() {
    elements.startDate.value = minDate;
    elements.endDate.value = maxDate;
    elements.channel.value = "all";
    elements.category.value = "all";
    applyFilters();
  }

  function bindEvents() {
    [elements.startDate, elements.endDate, elements.channel, elements.category].forEach((field) => {
      field.addEventListener("change", applyFilters);
    });
    elements.clearButton.addEventListener("click", resetFilters);
  }

  function showLoadError() {
    elements.tableBody.innerHTML = `
      <tr>
        <td colspan="5" class="table-empty">Não foi possível carregar os dados.</td>
      </tr>
    `;
    updateKpis([]);
    updateChart([]);
  }

  async function loadSales() {
    const response = await fetch("assets/data/sales.json");
    if (!response.ok) {
      throw new Error(`Falha ao carregar arquivo JSON: ${response.status}`);
    }
    return response.json();
  }

  async function init() {
    setCurrentYear();

    try {
      const result = await loadSales();
      sales = Array.isArray(result)
        ? result.sort((a, b) => a.date.localeCompare(b.date))
        : [];

      if (!sales.length) {
        showLoadError();
        return;
      }

      setupFilters();
      bindEvents();
      applyFilters();
    } catch (error) {
      console.error(error);
      showLoadError();
    }
  }

  init();
})();
