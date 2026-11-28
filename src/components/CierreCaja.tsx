import React, { useState, useEffect } from "react";
import jsPDF from "jspdf";
import "jspdf-autotable";
import * as XLSX from "xlsx";
import Pagination from "./Pagination";
import {
  DollarSign,
  QrCode,
  Shield,
  TrendingUp,
  Receipt,
  Package,
  Calendar,
  User,
  FileText,
  RefreshCw,
  Download,
  CheckCircle,
  AlertCircle,
  PieChart,
  Info,
} from "lucide-react";
import logo from "../img/logo1.png";

declare module "jspdf" {
  interface jsPDF {
    autoTable: (options: any) => void;
    lastAutoTable: any;
  }
}

// Estructura de Resumen devuelta por el Backend
interface ResumenCierre {
  totalVentasBrutas: number;
  totalDescuentos: number;
  totalVentasNetas: number;
  totalCapital: number;
  utilidadEstimada: number;
  cantidadVentas: number;
  cuentasPorCobrarSeguros: number;
}

// Desglose de Seguros / Áreas
interface ItemDesgloseSeguro {
  seguroId?: number | null;
  seguroNombre?: string;
  seguro?: string; // compatibilidad
  porcentajeMargen?: number;
  esSeguro: boolean;
  cantidadVentas: number;
  totalBruto?: number;
  subtotal?: number; // compatibilidad
  totalDescuento?: number;
  descuentoTotal?: number; // compatibilidad
  totalNeto: number;
  capital?: number;
  ganancia?: number;
}

// Desglose de Métodos de Pago
interface ItemDesgloseTipoPago {
  tipoPago: string;
  total: number;
  cantidadVentas: number;
}

// Detalle de Venta
interface VentaCierre {
  ventaId: number;
  fecha: string;
  cliente: string;
  seguro?: string;
  esSeguro?: boolean;
  totalBruto?: number;
  subtotal?: number; // compatibilidad
  descuento?: number;
  descuentoTotal?: number; // compatibilidad
  totalNeto?: number;
  totalVenta?: number; // compatibilidad
  capital?: number;
  ganancia?: number;
  tipoPago: string;
  cantidadItems?: number;
}

// Estructura completa de la respuesta del Backend
interface CierreCajaData {
  fechaInicio?: string;
  fechaFin?: string;
  resumen?: ResumenCierre;
  // Campos planos (compatibilidad si el backend envía claves en la raíz):
  totalVentas?: number;
  totalProductosVendidos?: number;
  subtotalBruto?: number;
  totalDescuentos?: number;
  totalNetoRecaudado?: number;
  costoTotalEstimado?: number;
  utilidadBrutaEstimada?: number;

  desglosePorSeguro?: ItemDesgloseSeguro[];
  desglosePorTipoPago?: ItemDesgloseTipoPago[];
  desglosePorMetodoPago?: ItemDesgloseTipoPago[]; // compatibilidad

  ventas?: VentaCierre[];
}

interface Usuario {
  id: number;
  nombre: string;
  usuarioNombre: string;
}

interface Configuracion {
  nombre: string;
  telefono: string;
  direccion: string;
}

const CierreCaja: React.FC = () => {
  const hoyStr = new Date().toISOString().split("T")[0];
  const [fechaIni, setFechaIni] = useState(hoyStr);
  const [fechaFin, setFechaFin] = useState(hoyStr);
  const [idUsuario, setIdUsuario] = useState<string>("");
  const [usuarios, setUsuarios] = useState<Usuario[]>([]);
  const [configuracion, setConfiguracion] = useState<Configuracion[]>([]);
  const [data, setData] = useState<CierreCajaData | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [currentPage, setCurrentPage] = useState(1);
  const [itemsPerPage, setItemsPerPage] = useState(10);

  useEffect(() => {
    setCurrentPage(1);
  }, [fechaIni, fechaFin, idUsuario, data]);

  useEffect(() => {
    fetch("http://localhost:5000/api/Usuarios/ListarUsuariosActivos")
      .then((res) => (res.ok ? res.json() : []))
      .then((u) => setUsuarios(u))
      .catch(() => {});

    fetch("http://localhost:5000/api/Configuracions/ListarConfiguracionActivos")
      .then((res) => (res.ok ? res.json() : []))
      .then((c) => setConfiguracion(c))
      .catch(() => {});
  }, []);

  const fetchCierreCaja = async () => {
    if (!fechaIni || !fechaFin) return;
    setLoading(true);
    setError(null);

    // Se envían ambos formatos de parámetros para máxima compatibilidad con ASP.NET Core
    let url = `http://localhost:5000/api/Ventas/CierreCaja?fechaInicio=${fechaIni}&fechaFin=${fechaFin}&fechaIni=${fechaIni}&fechafin=${fechaFin}`;
    if (idUsuario) {
      url += `&idusuario=${idUsuario}`;
    }

    try {
      const res = await fetch(url);
      if (!res.ok) {
        throw new Error(
          `Error en el servidor al obtener cierre de caja (Código ${res.status})`
        );
      }
      const json: CierreCajaData = await res.json();
      setData(json);
    } catch (err) {
      console.error("Error al cargar cierre de caja:", err);
      setError(err instanceof Error ? err.message : "Error desconocido");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchCierreCaja();
  }, [fechaIni, fechaFin, idUsuario]);

  // Normalización de Métricas del Resumen
  const resumenGeneral = {
    totalVentasBrutas: Number(
      data?.resumen?.totalVentasBrutas ?? data?.subtotalBruto ?? 0
    ),
    totalDescuentos: Number(
      data?.resumen?.totalDescuentos ?? data?.totalDescuentos ?? 0
    ),
    totalVentasNetas: Number(
      data?.resumen?.totalVentasNetas ?? data?.totalNetoRecaudado ?? 0
    ),
    totalCapital: Number(
      data?.resumen?.totalCapital ?? data?.costoTotalEstimado ?? 0
    ),
    utilidadEstimada: Number(
      data?.resumen?.utilidadEstimada ?? data?.utilidadBrutaEstimada ?? 0
    ),
    cantidadVentas: Number(
      data?.resumen?.cantidadVentas ??
        data?.totalVentas ??
        data?.ventas?.length ??
        0
    ),
    cuentasPorCobrarSeguros: Number(
      data?.resumen?.cuentasPorCobrarSeguros ??
        (data?.desglosePorSeguro
          ?.filter((s) => s.esSeguro)
          .reduce((sum, s) => sum + Number(s.totalNeto || 0), 0) ?? 0)
    ),
  };

  // Normalización de Seguros / Áreas
  const listaSeguros = (data?.desglosePorSeguro || []).map((s) => {
    const nombre =
      s.seguroNombre || s.seguro || (s.esSeguro ? "CONVENIO" : "PARTICULARES");
    const totalNeto = Number(s.totalNeto ?? 0);
    const totalBruto = Number(s.totalBruto ?? s.subtotal ?? totalNeto);
    const totalDescuento = Number(s.totalDescuento ?? s.descuentoTotal ?? 0);
    const capital = Number(s.capital ?? 0);
    const ganancia = Number(s.ganancia ?? (totalNeto - capital));
    return {
      seguroId: s.seguroId,
      nombre,
      porcentajeMargen: s.porcentajeMargen,
      esSeguro: Boolean(s.esSeguro),
      cantidadVentas: Number(s.cantidadVentas ?? 0),
      totalBruto,
      totalDescuento,
      totalNeto,
      capital,
      ganancia,
    };
  });

  // Normalización de Métodos de Pago
  const listaTiposPago = (
    data?.desglosePorTipoPago ||
    data?.desglosePorMetodoPago ||
    []
  ).map((m) => ({
    tipoPago: m.tipoPago || "OTRO",
    total: Number(m.total ?? 0),
    cantidadVentas: Number(m.cantidadVentas ?? 0),
  }));

  const totalEfectivo =
    listaTiposPago.find((m) => m.tipoPago?.toUpperCase().includes("EFECTIVO"))
      ?.total ?? 0;
  const totalQR =
    listaTiposPago.find((m) => m.tipoPago?.toUpperCase().includes("QR"))
      ?.total ?? 0;
  const totalCreditoConvenio =
    listaTiposPago.find(
      (m) =>
        m.tipoPago?.toUpperCase().includes("CONVENIO") ||
        m.tipoPago?.toUpperCase().includes("CREDITO")
    )?.total ?? 0;

  const totalGeneralVentasSeguros = listaSeguros.reduce(
    (acc, s) => acc + s.cantidadVentas,
    0
  );

  // --- GENERACIÓN DEL PDF IDÉNTICO AL DOCUMENTO IMPRESO ---
  const generarPDFCierre = () => {
    if (!data) return;

    try {
      const usuarioLogueado = localStorage.getItem("userName") || "Usuario del Sistema";
      const cajeroSeleccionado = usuarios.find((u) => u.id.toString() === idUsuario);
      const nombreCajero = cajeroSeleccionado
        ? cajeroSeleccionado.nombre
        : "Todos los cajeros (General)";
      const esCajeroEspecifico = !!cajeroSeleccionado;

      const doc = new jsPDF({
        orientation: "portrait",
        unit: "mm",
        format: "a4",
      });
      const pageWidth = doc.internal.pageSize.width;
      const pageHeight = doc.internal.pageSize.height;

      // Encabezado visual
      doc.setFillColor(30, 64, 175);
      doc.rect(0, 0, pageWidth, 16, "F");

      // Logo
      try {
        doc.addImage(logo, "PNG", 14, 3, 18, 10);
      } catch (e) {}

      // Título en la barra superior
      doc.setFontSize(11.5);
      doc.setTextColor(255, 255, 255);
      doc.setFont("helvetica", "bold");
      const tituloHeader = esCajeroEspecifico
        ? `INFORME DE CIERRE DE CAJA - ${cajeroSeleccionado.nombre.toUpperCase()}`
        : "INFORME DE CIERRE DE CAJA - TODOS LOS CAJEROS";
      doc.text(tituloHeader, pageWidth / 2, 11, {
        align: "center",
      });

      doc.setTextColor(0, 0, 0);

      // Subtítulo
      doc.setFontSize(11);
      doc.setFont("helvetica", "bold");
      doc.text("ÁREA DE FARMACIA", pageWidth / 2, 22, { align: "center" });

      // Cajero y Periodo a la izquierda
      doc.setFontSize(8.5);
      doc.setFont("helvetica", "bold");
      doc.text("Cajero / Responsable:", 14, 29);
      doc.setFont("helvetica", "normal");
      doc.text(
        esCajeroEspecifico
          ? `${cajeroSeleccionado.nombre} (${cajeroSeleccionado.usuarioNombre || "Cajero"})`
          : "Todos los cajeros (Cierre General Consolidado)",
        50,
        29
      );

      doc.setFont("helvetica", "bold");
      doc.text("Periodo:", 14, 34);
      doc.setFont("helvetica", "normal");
      doc.text(
        `${data.fechaInicio || fechaIni} al ${data.fechaFin || fechaFin}`,
        30,
        34
      );

      // Farmacia y Generador a la derecha
      const farmaciaInfo = configuracion[0];
      doc.setFontSize(8);
      if (farmaciaInfo) {
        doc.text(
          `${farmaciaInfo.nombre} | Tel: ${farmaciaInfo.telefono}`,
          pageWidth - 14,
          29,
          { align: "right" }
        );
      }
      doc.setFont("helvetica", "bold");
      doc.text(
        `Generado por: ${usuarioLogueado}`,
        pageWidth - 14,
        34,
        { align: "right" }
      );
      doc.setFont("helvetica", "normal");
      doc.text(
        `Fecha de emisión: ${new Date().toLocaleDateString()} ${new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}`,
        pageWidth - 14,
        38,
        { align: "right" }
      );

      let currentY = 42;

      // ==========================================
      // 1. RESUMEN GENERAL
      // ==========================================
      doc.setFontSize(10);
      doc.setFont("helvetica", "bold");
      doc.text("1. RESUMEN GENERAL", 14, currentY);

      doc.autoTable({
        head: [["Concepto", "Importe"]],
        body: [
          ["Venta bruta", `Bs ${resumenGeneral.totalVentasBrutas.toFixed(2)}`],
          [
            "Descuentos otorgados",
            `Bs ${resumenGeneral.totalDescuentos.toFixed(2)}`,
          ],
          ["Venta neta", `Bs ${resumenGeneral.totalVentasNetas.toFixed(2)}`],
          [
            "Capital / costo de productos vendidos",
            `Bs ${resumenGeneral.totalCapital.toFixed(2)}`,
          ],
          [
            "UTILIDAD BRUTA ESTIMADA",
            `Bs ${resumenGeneral.utilidadEstimada.toFixed(2)}`,
          ],
        ],
        startY: currentY + 2,
        theme: "grid",
        styles: { fontSize: 8.5, cellPadding: 2 },
        headStyles: {
          fillColor: [30, 64, 175],
          textColor: 255,
          fontStyle: "bold",
        },
        columnStyles: {
          0: { cellWidth: 120 },
          1: { halign: "right", fontStyle: "bold" },
        },
      });

      currentY = doc.lastAutoTable.finalY + 6;

      // ==========================================
      // 2. DESGLOSE DE VENTAS POR ÁREA
      // ==========================================
      doc.setFontSize(10);
      doc.setFont("helvetica", "bold");
      doc.text("2. DESGLOSE DE VENTAS POR ÁREA", 14, currentY);

      const rowsArea = listaSeguros.map((s) => [
        s.nombre,
        s.cantidadVentas,
        `Bs ${s.totalDescuento.toFixed(2)}`,
        `Bs ${s.totalNeto.toFixed(2)}`,
      ]);
      rowsArea.push([
        "TOTAL",
        totalGeneralVentasSeguros,
        `Bs ${resumenGeneral.totalDescuentos.toFixed(2)}`,
        `Bs ${resumenGeneral.totalVentasNetas.toFixed(2)}`,
      ]);

      doc.autoTable({
        head: [
          [
            "Área / convenio",
            "Cantidad de ventas",
            "Descuento",
            "Venta neta",
          ],
        ],
        body: rowsArea,
        startY: currentY + 2,
        theme: "grid",
        styles: { fontSize: 8.5, cellPadding: 2 },
        headStyles: {
          fillColor: [30, 64, 175],
          textColor: 255,
          fontStyle: "bold",
        },
        columnStyles: {
          1: { halign: "center" },
          2: { halign: "right" },
          3: { halign: "right", fontStyle: "bold" },
        },
      });

      currentY = doc.lastAutoTable.finalY + 6;

      // ==========================================
      // 3. CONTROL DE CAPITAL Y GANANCIAS POR ÁREA (VALORES EXACTOS)
      // ==========================================
      doc.setFontSize(10);
      doc.setFont("helvetica", "bold");
      doc.text("3. CONTROL DE CAPITAL Y GANANCIAS POR ÁREA", 14, currentY);

      const rowsCapital = listaSeguros.map((s) => [
        s.nombre,
        `Bs ${s.totalNeto.toFixed(2)}`,
        `Bs ${s.capital.toFixed(2)}`,
        `Bs ${s.ganancia.toFixed(2)}`,
      ]);
      rowsCapital.push([
        "TOTAL",
        `Bs ${resumenGeneral.totalVentasNetas.toFixed(2)}`,
        `Bs ${resumenGeneral.totalCapital.toFixed(2)}`,
        `Bs ${resumenGeneral.utilidadEstimada.toFixed(2)}*`,
      ]);

      doc.autoTable({
        head: [["Área / convenio", "Venta neta", "Capital", "Ganancia"]],
        body: rowsCapital,
        startY: currentY + 2,
        theme: "grid",
        styles: { fontSize: 8.5, cellPadding: 2 },
        headStyles: {
          fillColor: [30, 64, 175],
          textColor: 255,
          fontStyle: "bold",
        },
        columnStyles: {
          1: { halign: "right" },
          2: { halign: "right" },
          3: { halign: "right", fontStyle: "bold" },
        },
      });

      currentY = doc.lastAutoTable.finalY + 2.5;
      doc.setFontSize(7.5);
      doc.setFont("helvetica", "italic");
      doc.setTextColor(110);
      doc.text(
        "*Valores calculados de costo y margen de adquisición exactos conciliados en el sistema.",
        14,
        currentY
      );
      doc.setTextColor(0);

      currentY += 5;

      // ==========================================
      // 4. CUENTAS PENDIENTES DE COBRO
      // ==========================================
      doc.setFontSize(10);
      doc.setFont("helvetica", "bold");
      doc.text("4. CUENTAS PENDIENTES DE COBRO", 14, currentY);

      const segurosPorCobrar = listaSeguros.filter((s) => s.esSeguro);
      const rowsCobranza: any[] = segurosPorCobrar.map((s) => [
        `Por cobrar a: ${s.nombre}`,
        `Bs ${s.totalNeto.toFixed(2)}`,
      ]);
      rowsCobranza.push([
        "TOTAL POR COBRAR A SEGUROS Y CONVENIOS",
        `Bs ${resumenGeneral.cuentasPorCobrarSeguros.toFixed(2)}`,
      ]);

      doc.autoTable({
        head: [["Concepto", "Importe"]],
        body: rowsCobranza,
        startY: currentY + 2,
        theme: "grid",
        styles: { fontSize: 8.5, cellPadding: 2 },
        headStyles: {
          fillColor: [30, 64, 175],
          textColor: 255,
          fontStyle: "bold",
        },
        columnStyles: {
          0: { cellWidth: 120 },
          1: { halign: "right", fontStyle: "bold" },
        },
      });

      currentY = doc.lastAutoTable.finalY + 6;

      // Control de salto de página antes de conclusiones y firmas
      if (currentY > pageHeight - 55) {
        doc.addPage();
        currentY = 20;
      }

      // ==========================================
      // 5. OBSERVACIONES Y CONCLUSIÓN
      // ==========================================
      doc.setFontSize(10);
      doc.setFont("helvetica", "bold");
      doc.text("5. OBSERVACIONES Y CONCLUSIÓN", 14, currentY);

      currentY += 4;
      doc.setFontSize(8.2);
      doc.setFont("helvetica", "normal");

      const sujetoCajero = esCajeroEspecifico
        ? `el arqueo y cierre de caja correspondiente a ${cajeroSeleccionado.nombre}`
        : "el arqueo general consolidado de todos los cajeros";

      const p1 = `Durante el periodo informado del ${data.fechaInicio || fechaIni} al ${data.fechaFin || fechaFin}, ${sujetoCajero} registró ${resumenGeneral.cantidadVentas} ventas. Las ventas netas alcanzaron Bs ${resumenGeneral.totalVentasNetas.toFixed(2)} y el sistema reportó una utilidad bruta estimada de Bs ${resumenGeneral.utilidadEstimada.toFixed(2)} sobre un capital invertido de Bs ${resumenGeneral.totalCapital.toFixed(2)}.`;
      const lp1 = doc.splitTextToSize(p1, pageWidth - 28);
      doc.text(lp1, 14, currentY);
      currentY += lp1.length * 3.8 + 2;

      const p2 = `Se mantiene el control independiente por área para particulares y convenios (BANCA, PANBOL, COSML, etc.), registrando el costo de adquisición de los productos vendidos, descuentos otorgados, ganancia y montos pendientes de cobro a instituciones por Bs ${resumenGeneral.cuentasPorCobrarSeguros.toFixed(2)}.`;
      const lp2 = doc.splitTextToSize(p2, pageWidth - 28);
      doc.text(lp2, 14, currentY);
      currentY += lp2.length * 3.8 + 2;

      const p3 = `Observación de liquidación: Se registra Efectivo en caja por Bs ${totalEfectivo.toFixed(2)}, transferencias QR por Bs ${totalQR.toFixed(2)}${totalCreditoConvenio > 0 ? ` y Crédito Convenio por Bs ${totalCreditoConvenio.toFixed(2)}` : ""}. Se recomienda verificar los comprobantes físicos y arqueo diario conciliado. Informe emitido por ${usuarioLogueado}.`;
      const lp3 = doc.splitTextToSize(p3, pageWidth - 28);
      doc.text(lp3, 14, currentY);
      currentY += lp3.length * 3.8 + 8;

      if (currentY > pageHeight - 45) {
        doc.addPage();
        currentY = 25;
      }

      // Firmas
      doc.setDrawColor(150);
      doc.setLineWidth(0.4);
      doc.line(25, currentY + 12, 90, currentY + 12);
      doc.line(pageWidth - 90, currentY + 12, pageWidth - 25, currentY + 12);

      doc.setFontSize(8.5);
      doc.setFont("helvetica", "bold");
      doc.text(
        "Firma Elaborado / Responsable",
        57.5,
        currentY + 16,
        { align: "center" }
      );
      doc.text(
        esCajeroEspecifico ? `Firma Cajero(a): ${cajeroSeleccionado.nombre}` : "Firma Revisado / Administración",
        pageWidth - 57.5,
        currentY + 16,
        { align: "center" }
      );

      doc.setFontSize(8);
      doc.setFont("helvetica", "normal");
      doc.text(`Aclaración: ${usuarioLogueado}`, 25, currentY + 21);
      doc.text(
        esCajeroEspecifico ? `Aclaración: ${cajeroSeleccionado.nombre}` : "Aclaración: ________________________",
        pageWidth - 90,
        currentY + 21
      );

      doc.setFontSize(7);
      doc.setTextColor(110);
      doc.text(`Generado por: ${usuarioLogueado}`, 25, currentY + 25);
      doc.text(
        esCajeroEspecifico ? `Cierre individual de: ${cajeroSeleccionado.nombre}` : "Arqueo general de todos los cajeros",
        pageWidth - 90,
        currentY + 25
      );
      doc.setTextColor(0);

      // ANEXO EN SEGUNDA PÁGINA: DETALLE DE VENTAS CONCILIADAS
      if (data.ventas && data.ventas.length > 0) {
        doc.addPage();

        doc.setFillColor(30, 64, 175);
        doc.rect(0, 0, pageWidth, 14, "F");
        doc.setFontSize(10.5);
        doc.setTextColor(255, 255, 255);
        doc.setFont("helvetica", "bold");
        doc.text(
          `ANEXO: VENTAS CONCILIADAS - ${esCajeroEspecifico ? cajeroSeleccionado.nombre.toUpperCase() : "TODOS LOS CAJEROS"}`,
          pageWidth / 2,
          9.5,
          { align: "center" }
        );
        doc.setTextColor(0, 0, 0);

        const rowsVentas = data.ventas.map((v) => [
          `#${v.ventaId}`,
          v.fecha ? v.fecha.replace("T", " ").substring(0, 16) : "",
          v.cliente,
          v.seguro || (v.esSeguro ? "Seguro" : "Particular"),
          v.tipoPago,
          `Bs ${Number(v.totalNeto ?? v.totalVenta ?? 0).toFixed(2)}`,
          `Bs ${Number(v.capital ?? 0).toFixed(2)}`,
          `Bs ${Number(v.ganancia ?? 0).toFixed(2)}`,
        ]);

        doc.autoTable({
          head: [
            [
              "Nº",
              "Fecha / Hora",
              "Cliente",
              "Seguro",
              "Pago",
              "Venta Neta",
              "Capital",
              "Ganancia",
            ],
          ],
          body: rowsVentas,
          startY: 18,
          theme: "grid",
          styles: { fontSize: 7, halign: "center", cellPadding: 1.8 },
          headStyles: { fillColor: [30, 64, 175], textColor: 255 },
          columnStyles: { 2: { halign: "left" } },
        });
      }

      // Numeración de páginas y pie de página en todo el documento
      const totalPagesPdf = doc.getNumberOfPages();
      for (let i = 1; i <= totalPagesPdf; i++) {
        doc.setPage(i);
        doc.setFontSize(7.5);
        doc.setFont("helvetica", "normal");
        doc.setTextColor(120);
        doc.text(
          `Generado por: ${usuarioLogueado}  |  Cajero: ${nombreCajero}  |  Emisión: ${new Date().toLocaleDateString()} ${new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}`,
          14,
          pageHeight - 6
        );
        doc.text(
          `Página ${i} de ${totalPagesPdf}`,
          pageWidth - 14,
          pageHeight - 6,
          { align: "right" }
        );
      }

      const safeCajero = esCajeroEspecifico
        ? cajeroSeleccionado.nombre.replace(/\s+/g, "_")
        : "Todos_Los_Cajeros";
      doc.save(
        `cierre_caja_${safeCajero}_${data.fechaInicio || fechaIni}_${data.fechaFin || fechaFin}.pdf`
      );
    } catch (err) {
      console.error("Error al exportar PDF de cierre de caja:", err);
    }
  };

  // --- EXPORTAR A EXCEL ESTRUCTURADO ---
  const generarExcelCierre = () => {
    if (!data) return;
    try {
      const wb = XLSX.utils.book_new();

      // 1. Resumen General
      const resumenData = [
        { Concepto: "Período Inicio", Valor: data.fechaInicio || fechaIni },
        { Concepto: "Período Fin", Valor: data.fechaFin || fechaFin },
        { Concepto: "Cantidad de Ventas Realizadas", Valor: resumenGeneral.cantidadVentas },
        { Concepto: "Venta Bruta Total (Bs)", Valor: resumenGeneral.totalVentasBrutas.toFixed(2) },
        { Concepto: "Descuentos Otorgados (Bs)", Valor: resumenGeneral.totalDescuentos.toFixed(2) },
        { Concepto: "Venta Neta Total (Bs)", Valor: resumenGeneral.totalVentasNetas.toFixed(2) },
        { Concepto: "Capital / Costo de Productos (Bs)", Valor: resumenGeneral.totalCapital.toFixed(2) },
        { Concepto: "Utilidad Bruta Estimada (Bs)", Valor: resumenGeneral.utilidadEstimada.toFixed(2) },
        { Concepto: "Cuentas por Cobrar a Seguros (Bs)", Valor: resumenGeneral.cuentasPorCobrarSeguros.toFixed(2) },
      ];
      const wsResumen = XLSX.utils.json_to_sheet(resumenData);
      XLSX.utils.book_append_sheet(wb, wsResumen, "1. Resumen General");

      // 2. Desglose de Ventas por Área
      const areaData = listaSeguros.map((s) => ({
        "Área / Convenio": s.nombre,
        "Cantidad de Ventas": s.cantidadVentas,
        "Descuento (Bs)": s.totalDescuento.toFixed(2),
        "Venta Neta (Bs)": s.totalNeto.toFixed(2),
        "% del Total": resumenGeneral.totalVentasNetas > 0
          ? `${((s.totalNeto / resumenGeneral.totalVentasNetas) * 100).toFixed(1)}%`
          : "0%",
      }));
      const wsArea = XLSX.utils.json_to_sheet(areaData);
      XLSX.utils.book_append_sheet(wb, wsArea, "2. Ventas por Área");

      // 3. Control de Capital y Ganancias por Área
      const capitalData = listaSeguros.map((s) => ({
        "Área / Convenio": s.nombre,
        "Margen (%)": s.porcentajeMargen !== undefined ? `${s.porcentajeMargen}%` : "N/D",
        "Venta Neta (Bs)": s.totalNeto.toFixed(2),
        "Capital / Costo (Bs)": s.capital.toFixed(2),
        "Ganancia (Bs)": s.ganancia.toFixed(2),
      }));
      const wsCapital = XLSX.utils.json_to_sheet(capitalData);
      XLSX.utils.book_append_sheet(wb, wsCapital, "3. Capital y Ganancias");

      // 4. Cuentas Pendientes de Cobro
      const segurosPorCobrar = listaSeguros.filter((s) => s.esSeguro);
      const cobranzaData = segurosPorCobrar.map((s) => ({
        "Institución / Seguro": s.nombre,
        "Cantidad de Ventas": s.cantidadVentas,
        "Monto por Cobrar (Bs)": s.totalNeto.toFixed(2),
        "% de Cartera": resumenGeneral.cuentasPorCobrarSeguros > 0
          ? `${((s.totalNeto / resumenGeneral.cuentasPorCobrarSeguros) * 100).toFixed(1)}%`
          : "0%",
      }));
      const wsCobranza = XLSX.utils.json_to_sheet(cobranzaData);
      XLSX.utils.book_append_sheet(wb, wsCobranza, "4. Cuentas por Cobrar");

      // 5. Métodos de Pago
      const metodosData = listaTiposPago.map((m) => ({
        "Método de Pago": m.tipoPago,
        "Cantidad de Ventas": m.cantidadVentas,
        "Total Recaudado (Bs)": m.total.toFixed(2),
      }));
      const wsMetodos = XLSX.utils.json_to_sheet(metodosData);
      XLSX.utils.book_append_sheet(wb, wsMetodos, "5. Métodos de Pago");

      // 6. Ventas Conciliadas
      if (data.ventas && data.ventas.length > 0) {
        const ventasData = data.ventas.map((v) => ({
          "Nº Venta": v.ventaId,
          Fecha: v.fecha,
          Cliente: v.cliente,
          Seguro: v.seguro || (v.esSeguro ? "Seguro" : "Particular"),
          "Tipo Pago": v.tipoPago,
          "Venta Neta (Bs)": Number(v.totalNeto ?? v.totalVenta ?? 0).toFixed(2),
          "Capital (Bs)": Number(v.capital ?? 0).toFixed(2),
          "Ganancia (Bs)": Number(v.ganancia ?? 0).toFixed(2),
        }));
        const wsVentas = XLSX.utils.json_to_sheet(ventasData);
        XLSX.utils.book_append_sheet(wb, wsVentas, "6. Ventas Conciliadas");
      }

      XLSX.writeFile(
        wb,
        `informe_cierre_caja_${data.fechaInicio || fechaIni}_${data.fechaFin || fechaFin}.xlsx`
      );
    } catch (err) {
      console.error("Error al exportar Excel de cierre de caja:", err);
    }
  };

  return (
    <div className="space-y-6">
      {/* Controles de Filtros y Exportación */}
      <div className="bg-white p-4 rounded-xl shadow-sm border border-gray-200">
        <div className="flex flex-wrap items-end gap-3 justify-between">
          <div className="flex flex-wrap items-center gap-3">
            <div>
              <label className="block text-xs font-semibold text-gray-600 mb-1">
                Fecha Desde
              </label>
              <input
                type="date"
                value={fechaIni}
                onChange={(e) => setFechaIni(e.target.value)}
                className="border border-gray-300 rounded-lg px-3 py-1.5 text-sm focus:ring-2 focus:ring-blue-500 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-gray-600 mb-1">
                Fecha Hasta
              </label>
              <input
                type="date"
                value={fechaFin}
                onChange={(e) => setFechaFin(e.target.value)}
                className="border border-gray-300 rounded-lg px-3 py-1.5 text-sm focus:ring-2 focus:ring-blue-500 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-gray-600 mb-1">
                Cajero / Usuario
              </label>
              <select
                value={idUsuario}
                onChange={(e) => setIdUsuario(e.target.value)}
                className="border border-gray-300 rounded-lg px-3 py-1.5 text-sm bg-white focus:ring-2 focus:ring-blue-500 focus:outline-none min-w-[180px]"
              >
                <option value="">Todos los cajeros</option>
                {usuarios.map((u) => (
                  <option key={u.id} value={u.id}>
                    {u.nombre} ({u.usuarioNombre})
                  </option>
                ))}
              </select>
            </div>

            <button
              onClick={fetchCierreCaja}
              disabled={loading}
              className="mt-5 flex items-center gap-1.5 bg-gray-100 hover:bg-gray-200 text-gray-700 px-3 py-2 rounded-lg text-sm font-medium transition cursor-pointer"
            >
              <RefreshCw size={15} className={loading ? "animate-spin" : ""} />
              Actualizar
            </button>
          </div>

          <div className="flex items-center gap-2 mt-2 sm:mt-0">
            <button
              onClick={generarExcelCierre}
              disabled={!data || resumenGeneral.cantidadVentas === 0}
              style={{ backgroundColor: "#16a34a", color: "#ffffff" }}
              className="flex items-center gap-2 px-3.5 py-2 rounded-lg text-sm font-semibold shadow-md transition disabled:opacity-50 cursor-pointer hover:opacity-95"
            >
              <Download size={16} />
              <span>Excel</span>
            </button>

            <button
              onClick={generarPDFCierre}
              disabled={!data || resumenGeneral.cantidadVentas === 0}
              style={{ backgroundColor: "#2563eb", color: "#ffffff" }}
              className="flex items-center gap-2 px-3.5 py-2 rounded-lg text-sm font-semibold shadow-md transition disabled:opacity-50 cursor-pointer hover:opacity-95"
            >
              <FileText size={16} />
              <span>Exportar PDF</span>
            </button>
          </div>
        </div>
      </div>

      {loading && (
        <div className="text-center py-10 bg-white rounded-xl border border-gray-200">
          <RefreshCw className="h-8 w-8 animate-spin mx-auto text-blue-600 mb-2" />
          <p className="text-gray-500 text-sm">
            Consultando y conciliando cierre de caja...
          </p>
        </div>
      )}

      {error && (
        <div className="bg-red-50 border-l-4 border-red-500 p-4 rounded-lg">
          <p className="text-red-700 text-sm font-medium">{error}</p>
        </div>
      )}

      {!loading && data && (
        <>
          {/* Tarjetas Principales de Arqueo y Fondos */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {/* Dinero Físico en Caja */}
            <div className="bg-white p-5 rounded-xl border-l-4 border-green-500 shadow-sm border border-gray-100">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-xs font-bold text-gray-500 uppercase tracking-wider">
                    Efectivo en Caja
                  </p>
                  <h3 className="text-2xl font-extrabold text-green-700 mt-1">
                    Bs {totalEfectivo.toFixed(2)}
                  </h3>
                </div>
                <div className="p-3 bg-green-50 rounded-xl text-green-600">
                  <DollarSign size={24} />
                </div>
              </div>
              <p className="text-[11px] text-gray-500 mt-2">
                Dinero en billetes y monedas en custodia de caja.
              </p>
            </div>

            {/* Dinero Digital (QR) */}
            <div className="bg-white p-5 rounded-xl border-l-4 border-blue-500 shadow-sm border border-gray-100">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-xs font-bold text-gray-500 uppercase tracking-wider">
                    Banco / Transferencias (QR)
                  </p>
                  <h3 className="text-2xl font-extrabold text-blue-700 mt-1">
                    Bs {totalQR.toFixed(2)}
                  </h3>
                </div>
                <div className="p-3 bg-blue-50 rounded-xl text-blue-600">
                  <QrCode size={24} />
                </div>
              </div>
              <p className="text-[11px] text-gray-500 mt-2">
                Acreditado directamente en cuenta bancaria.
              </p>
            </div>

            {/* Cuentas por Cobrar a Seguros */}
            <div className="bg-white p-5 rounded-xl border-l-4 border-purple-500 shadow-sm border border-gray-100">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-xs font-bold text-gray-500 uppercase tracking-wider">
                    Por Cobrar a Seguros
                  </p>
                  <h3 className="text-2xl font-extrabold text-purple-700 mt-1">
                    Bs {resumenGeneral.cuentasPorCobrarSeguros.toFixed(2)}
                  </h3>
                </div>
                <div className="p-3 bg-purple-50 rounded-xl text-purple-600">
                  <Shield size={24} />
                </div>
              </div>
              <p className="text-[11px] text-gray-500 mt-2">
                Facturado a convenios pendiente de desembolso.
              </p>
            </div>

            {/* Venta Neta Total */}
            <div className="bg-white p-5 rounded-xl border-l-4 border-indigo-600 shadow-sm border border-gray-100">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-xs font-bold text-gray-500 uppercase tracking-wider">
                    Total Venta Neta
                  </p>
                  <h3 className="text-2xl font-extrabold text-indigo-700 mt-1">
                    Bs {resumenGeneral.totalVentasNetas.toFixed(2)}
                  </h3>
                </div>
                <div className="p-3 bg-indigo-50 rounded-xl text-indigo-600">
                  <Receipt size={24} />
                </div>
              </div>
              <p className="text-[11px] text-gray-500 mt-2">
                {resumenGeneral.cantidadVentas} transacciones en el período.
              </p>
            </div>
          </div>

          {/* Fila de Métricas Secundarias */}
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 bg-white p-4 rounded-xl border border-gray-200 text-center shadow-sm">
            <div className="border-r last:border-r-0">
              <p className="text-xs text-gray-500">Tickets / Ventas</p>
              <p className="text-lg font-bold text-gray-800">{resumenGeneral.cantidadVentas}</p>
            </div>
            <div className="border-r last:border-r-0">
              <p className="text-xs text-gray-500">Productos Vendidos</p>
              <p className="text-lg font-bold text-gray-800">
                {data.totalProductosVendidos || data.ventas?.reduce((acc, v) => acc + (v.cantidadItems || 1), 0) || 0}
              </p>
            </div>
            <div className="border-r last:border-r-0">
              <p className="text-xs text-gray-500">Capital / Costo Mercadería</p>
              <p className="text-lg font-bold text-slate-800">Bs {resumenGeneral.totalCapital.toFixed(2)}</p>
            </div>
            <div className="border-r last:border-r-0">
              <p className="text-xs text-gray-500">Descuentos Otorgados</p>
              <p className="text-lg font-bold text-red-600">
                {resumenGeneral.totalDescuentos > 0 ? `-Bs ${resumenGeneral.totalDescuentos.toFixed(2)}` : "Bs 0.00"}
              </p>
            </div>
            <div>
              <p className="text-xs text-gray-500 font-semibold text-emerald-700">Utilidad Bruta Estimada</p>
              <p className="text-lg font-extrabold text-emerald-700">Bs {resumenGeneral.utilidadEstimada.toFixed(2)}</p>
            </div>
          </div>

          {/* ========================================================= */}
          {/* FILA 1: DESGLOSE POR MÉTODO DE PAGO Y POR SEGURO/CONVENIO */}
          {/* ========================================================= */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Desglose por Método de Pago */}
            <div className="bg-white p-5 rounded-xl border border-gray-200 shadow-sm">
              <h3 className="text-md font-bold text-gray-800 mb-3 flex items-center gap-2">
                <Receipt className="text-blue-600" size={18} />
                Desglose por Método de Pago
              </h3>
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr>
                      <th
                        style={{ backgroundColor: "#2563eb", color: "#ffffff" }}
                        className="py-2.5 px-3 text-left"
                      >
                        Método de Pago
                      </th>
                      <th
                        style={{ backgroundColor: "#2563eb", color: "#ffffff" }}
                        className="py-2.5 px-3 text-center"
                      >
                        Cantidad de Ventas
                      </th>
                      <th
                        style={{ backgroundColor: "#2563eb", color: "#ffffff" }}
                        className="py-2.5 px-3 text-right"
                      >
                        Total Recaudado
                      </th>
                      <th
                        style={{ backgroundColor: "#2563eb", color: "#ffffff" }}
                        className="py-2.5 px-3 text-right"
                      >
                        % Participación
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100">
                    {listaTiposPago.length === 0 ? (
                      <tr>
                        <td colSpan={4} className="py-4 text-center text-gray-400">
                          Sin transacciones registradas.
                        </td>
                      </tr>
                    ) : (
                      listaTiposPago.map((m, idx) => {
                        const pct =
                          resumenGeneral.totalVentasNetas > 0
                            ? (
                                (m.total / resumenGeneral.totalVentasNetas) *
                                100
                              ).toFixed(1)
                            : "0.0";
                        return (
                          <tr key={idx} className="hover:bg-gray-50">
                            <td className="py-2.5 px-3 font-semibold text-gray-800 flex items-center gap-2">
                              {m.tipoPago?.toUpperCase().includes("EFECTIVO") ? (
                                <DollarSign size={16} className="text-green-600" />
                              ) : m.tipoPago?.toUpperCase().includes("QR") ? (
                                <QrCode size={16} className="text-blue-600" />
                              ) : (
                                <Shield size={16} className="text-purple-600" />
                              )}
                              {m.tipoPago}
                            </td>
                            <td className="py-2.5 px-3 text-center text-gray-600">
                              {m.cantidadVentas}
                            </td>
                            <td className="py-2.5 px-3 text-right font-bold text-gray-900">
                              Bs {m.total.toFixed(2)}
                            </td>
                            <td className="py-2.5 px-3 text-right text-xs text-gray-500 font-medium">
                              {pct}%
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Desglose por Seguro / Convenio */}
            <div className="bg-white p-5 rounded-xl border border-gray-200 shadow-sm">
              <h3 className="text-md font-bold text-gray-800 mb-3 flex items-center gap-2">
                <PieChart className="text-blue-600" size={18} />
                Desglose de Ventas por Área / Convenio
              </h3>
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr>
                      <th
                        style={{ backgroundColor: "#2563eb", color: "#ffffff" }}
                        className="py-2.5 px-3 text-left"
                      >
                        Área / Convenio
                      </th>
                      <th
                        style={{ backgroundColor: "#2563eb", color: "#ffffff" }}
                        className="py-2.5 px-3 text-center"
                      >
                        Ventas
                      </th>
                      <th
                        style={{ backgroundColor: "#2563eb", color: "#ffffff" }}
                        className="py-2.5 px-3 text-right"
                      >
                        Descuento
                      </th>
                      <th
                        style={{ backgroundColor: "#2563eb", color: "#ffffff" }}
                        className="py-2.5 px-3 text-right"
                      >
                        Venta Neta
                      </th>
                      <th
                        style={{ backgroundColor: "#2563eb", color: "#ffffff" }}
                        className="py-2.5 px-3 text-right"
                      >
                        % Total
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100">
                    {listaSeguros.length === 0 ? (
                      <tr>
                        <td
                          colSpan={5}
                          className="py-4 text-center text-gray-400"
                        >
                          Sin registros de áreas en el período.
                        </td>
                      </tr>
                    ) : (
                      listaSeguros.map((s, idx) => {
                        const porcentajeTotal =
                          resumenGeneral.totalVentasNetas > 0
                            ? (
                                (s.totalNeto /
                                  resumenGeneral.totalVentasNetas) *
                                100
                              ).toFixed(1)
                            : "0.0";
                        return (
                          <tr key={idx} className="hover:bg-gray-50">
                            <td className="py-2.5 px-3 font-semibold text-gray-800">
                              <span
                                className={`inline-block px-2 py-0.5 rounded text-xs font-bold ${
                                  s.esSeguro
                                    ? "bg-purple-100 text-purple-800 border border-purple-200"
                                    : "bg-blue-100 text-blue-800 border border-blue-200"
                                }`}
                              >
                                {s.nombre}
                              </span>
                            </td>
                            <td className="py-2.5 px-3 text-center text-gray-600 font-medium">
                              {s.cantidadVentas}
                            </td>
                            <td className="py-2.5 px-3 text-right text-red-600 font-medium">
                              {s.totalDescuento > 0
                                ? `-Bs ${s.totalDescuento.toFixed(2)}`
                                : "Bs 0.00"}
                            </td>
                            <td className="py-2.5 px-3 text-right font-bold text-gray-900">
                              Bs {s.totalNeto.toFixed(2)}
                            </td>
                            <td className="py-2.5 px-3 text-right text-xs text-gray-500 font-medium">
                              {porcentajeTotal}%
                            </td>
                          </tr>
                        );
                      })
                    )}
                    {/* Fila Total */}
                    {listaSeguros.length > 0 && (
                      <tr className="bg-gray-100 font-bold border-t-2 border-gray-300">
                        <td className="py-2.5 px-3 text-gray-900">TOTAL</td>
                        <td className="py-2.5 px-3 text-center text-gray-900">
                          {totalGeneralVentasSeguros}
                        </td>
                        <td className="py-2.5 px-3 text-right text-red-600">
                          -Bs {resumenGeneral.totalDescuentos.toFixed(2)}
                        </td>
                        <td className="py-2.5 px-3 text-right text-blue-800 text-base">
                          Bs {resumenGeneral.totalVentasNetas.toFixed(2)}
                        </td>
                        <td className="py-2.5 px-3 text-right text-gray-700">
                          100%
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>

          {/* ========================================================= */}
          {/* FILA 2: CONTROL DE CAPITAL Y GANANCIAS POR ÁREA Y CUENTAS POR COBRAR */}
          {/* ========================================================= */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Control de Capital y Ganancias por Área (Valores Exactos) */}
            <div className="bg-white p-5 rounded-xl border border-gray-200 shadow-sm border-t-4 border-t-blue-600">
              <div className="flex items-center justify-between mb-3">
                <h3 className="text-md font-bold text-gray-800 flex items-center gap-2">
                  <TrendingUp className="text-blue-600" size={18} />
                  Control de Capital y Ganancias por Área
                </h3>
                <span className="text-[11px] bg-green-100 text-green-800 px-2 py-0.5 rounded font-bold">
                  Valores Exactos
                </span>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr>
                      <th
                        style={{ backgroundColor: "#2563eb", color: "#ffffff" }}
                        className="py-2.5 px-3 text-left"
                      >
                        Área / Convenio
                      </th>
                      <th
                        style={{ backgroundColor: "#2563eb", color: "#ffffff" }}
                        className="py-2.5 px-3 text-right"
                      >
                        Venta Neta
                      </th>
                      <th
                        style={{ backgroundColor: "#2563eb", color: "#ffffff" }}
                        className="py-2.5 px-3 text-right"
                      >
                        Capital
                      </th>
                      <th
                        style={{ backgroundColor: "#2563eb", color: "#ffffff" }}
                        className="py-2.5 px-3 text-right"
                      >
                        Ganancia
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100">
                    {listaSeguros.length === 0 ? (
                      <tr>
                        <td
                          colSpan={4}
                          className="py-4 text-center text-gray-400"
                        >
                          Sin datos para liquidar capital.
                        </td>
                      </tr>
                    ) : (
                      listaSeguros.map((s, idx) => (
                        <tr key={idx} className="hover:bg-gray-50">
                          <td className="py-2.5 px-3 font-semibold text-gray-800">
                            {s.nombre}
                          </td>
                          <td className="py-2.5 px-3 text-right font-medium text-gray-700">
                            Bs {s.totalNeto.toFixed(2)}
                          </td>
                          <td className="py-2.5 px-3 text-right font-medium text-slate-700">
                            Bs {s.capital.toFixed(2)}
                          </td>
                          <td className="py-2.5 px-3 text-right font-bold text-emerald-600">
                            Bs {s.ganancia.toFixed(2)}
                          </td>
                        </tr>
                      ))
                    )}
                    {/* Fila Total */}
                    {listaSeguros.length > 0 && (
                      <tr className="bg-gray-100 font-bold border-t-2 border-gray-300">
                        <td className="py-2.5 px-3 text-gray-900">TOTAL</td>
                        <td className="py-2.5 px-3 text-right text-blue-900">
                          Bs {resumenGeneral.totalVentasNetas.toFixed(2)}
                        </td>
                        <td className="py-2.5 px-3 text-right text-slate-900">
                          Bs {resumenGeneral.totalCapital.toFixed(2)}
                        </td>
                        <td className="py-2.5 px-3 text-right text-emerald-700 text-base">
                          Bs {resumenGeneral.utilidadEstimada.toFixed(2)}
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
              <p className="text-[11px] text-gray-500 mt-2 italic">
                *Costo y ganancia calculados con base en el margen de adquisición registrado en el sistema.
              </p>
            </div>

            {/* Cuentas Pendientes de Cobro (Instituciones / Seguros) */}
            <div className="bg-white p-5 rounded-xl border border-gray-200 shadow-sm border-t-4 border-t-purple-600">
              <h3 className="text-md font-bold text-gray-800 mb-3 flex items-center gap-2">
                <Shield className="text-purple-600" size={18} />
                Cuentas Pendientes de Cobro (Instituciones / Seguros)
              </h3>
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr>
                      <th
                        style={{ backgroundColor: "#2563eb", color: "#ffffff" }}
                        className="py-2.5 px-3 text-left"
                      >
                        Institución / Seguro
                      </th>
                      <th
                        style={{ backgroundColor: "#2563eb", color: "#ffffff" }}
                        className="py-2.5 px-3 text-center"
                      >
                        Ventas
                      </th>
                      <th
                        style={{ backgroundColor: "#2563eb", color: "#ffffff" }}
                        className="py-2.5 px-3 text-right"
                      >
                        Monto por Cobrar
                      </th>
                      <th
                        style={{ backgroundColor: "#2563eb", color: "#ffffff" }}
                        className="py-2.5 px-3 text-right"
                      >
                        % Cartera
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100">
                    {listaSeguros.filter((s) => s.esSeguro).length === 0 ? (
                      <tr>
                        <td
                          colSpan={4}
                          className="py-4 text-center text-gray-400"
                        >
                          No hay cuentas por cobrar a seguros en este período.
                        </td>
                      </tr>
                    ) : (
                      listaSeguros
                        .filter((s) => s.esSeguro)
                        .map((s, idx) => {
                          const pct =
                            resumenGeneral.cuentasPorCobrarSeguros > 0
                              ? (
                                  (s.totalNeto /
                                    resumenGeneral.cuentasPorCobrarSeguros) *
                                  100
                                ).toFixed(1)
                              : "0.0";
                          return (
                            <tr key={idx} className="hover:bg-gray-50">
                              <td className="py-2.5 px-3 font-semibold text-purple-900">
                                {s.nombre}
                              </td>
                              <td className="py-2.5 px-3 text-center text-gray-600 font-medium">
                                {s.cantidadVentas}
                              </td>
                              <td className="py-2.5 px-3 text-right font-bold text-gray-900">
                                Bs {s.totalNeto.toFixed(2)}
                              </td>
                              <td className="py-2.5 px-3 text-right text-xs text-gray-500 font-medium">
                                {pct}%
                              </td>
                            </tr>
                          );
                        })
                    )}
                    {/* Fila Total Cobranza */}
                    <tr className="bg-purple-50 font-bold border-t-2 border-purple-200">
                      <td colSpan={2} className="py-2.5 px-3 text-purple-950">
                        TOTAL POR COBRAR A SEGUROS Y CONVENIOS
                      </td>
                      <td className="py-2.5 px-3 text-right text-purple-900 text-base">
                        Bs {resumenGeneral.cuentasPorCobrarSeguros.toFixed(2)}
                      </td>
                      <td className="py-2.5 px-3 text-right text-purple-800">
                        100%
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </div>
          </div>

          {/* ========================================================= */}
          {/* FILA 3: RESUMEN GENERAL DE VENTAS Y CAPITAL */}
          {/* ========================================================= */}
          <div className="bg-white p-5 rounded-xl border border-gray-200 shadow-sm">
            <h3 className="text-md font-bold text-gray-800 mb-3 flex items-center gap-2">
              <Receipt className="text-blue-600" size={18} />
              Resumen General de Ventas y Capital
            </h3>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr>
                    <th
                      style={{ backgroundColor: "#2563eb", color: "#ffffff" }}
                      className="py-2.5 px-3 text-left"
                    >
                      Concepto
                    </th>
                    <th
                      style={{ backgroundColor: "#2563eb", color: "#ffffff" }}
                      className="py-2.5 px-3 text-right"
                    >
                      Importe (Bs)
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  <tr className="hover:bg-gray-50">
                    <td className="py-2.5 px-3 font-medium text-gray-700">
                      Venta bruta
                    </td>
                    <td className="py-2.5 px-3 text-right font-semibold text-gray-900">
                      Bs {resumenGeneral.totalVentasBrutas.toFixed(2)}
                    </td>
                  </tr>
                  <tr className="hover:bg-gray-50">
                    <td className="py-2.5 px-3 font-medium text-gray-700">
                      Descuentos otorgados
                    </td>
                    <td className="py-2.5 px-3 text-right font-semibold text-red-600">
                      {resumenGeneral.totalDescuentos > 0
                        ? `-Bs ${resumenGeneral.totalDescuentos.toFixed(2)}`
                        : "Bs 0.00"}
                    </td>
                  </tr>
                  <tr className="hover:bg-gray-50 bg-blue-50/40">
                    <td className="py-2.5 px-3 font-bold text-blue-900">
                      Venta neta
                    </td>
                    <td className="py-2.5 px-3 text-right font-bold text-blue-900 text-base">
                      Bs {resumenGeneral.totalVentasNetas.toFixed(2)}
                    </td>
                  </tr>
                  <tr className="hover:bg-gray-50">
                    <td className="py-2.5 px-3 font-medium text-gray-700">
                      Capital / costo de productos vendidos
                    </td>
                    <td className="py-2.5 px-3 text-right font-semibold text-slate-800">
                      Bs {resumenGeneral.totalCapital.toFixed(2)}
                    </td>
                  </tr>
                  <tr className="hover:bg-gray-50 bg-emerald-50">
                    <td className="py-2.5 px-3 font-extrabold text-emerald-800">
                      UTILIDAD BRUTA ESTIMADA
                    </td>
                    <td className="py-2.5 px-3 text-right font-extrabold text-emerald-700 text-base">
                      Bs {resumenGeneral.utilidadEstimada.toFixed(2)}
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>



          {/* ========================================================= */}
          {/* SECCIÓN 5: LISTADO DE VENTAS CONCILIADAS (PAGINADA) */}
          {/* ========================================================= */}
          {(() => {
            const totalPages =
              Math.ceil((data.ventas?.length || 0) / itemsPerPage) || 1;
            const paginatedVentas = (data.ventas || []).slice(
              (currentPage - 1) * itemsPerPage,
              currentPage * itemsPerPage
            );

            return (
              <div className="bg-white p-5 rounded-xl border border-gray-200 shadow-sm">
                <div className="flex justify-between items-center mb-4">
                  <h3 className="text-md font-bold text-gray-800 flex items-center gap-2">
                    <FileText className="text-blue-600" size={18} />
                    Ventas Conciliadas ({data.ventas?.length || 0})
                  </h3>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead>
                      <tr>
                        <th
                          style={{
                            backgroundColor: "#2563eb",
                            color: "#ffffff",
                          }}
                          className="py-2.5 px-3 text-left"
                        >
                          Nº Venta
                        </th>
                        <th
                          style={{
                            backgroundColor: "#2563eb",
                            color: "#ffffff",
                          }}
                          className="py-2.5 px-3 text-left"
                        >
                          Fecha / Hora
                        </th>
                        <th
                          style={{
                            backgroundColor: "#2563eb",
                            color: "#ffffff",
                          }}
                          className="py-2.5 px-3 text-left"
                        >
                          Cliente
                        </th>
                        <th
                          style={{
                            backgroundColor: "#2563eb",
                            color: "#ffffff",
                          }}
                          className="py-2.5 px-3 text-left"
                        >
                          Seguro
                        </th>
                        <th
                          style={{
                            backgroundColor: "#2563eb",
                            color: "#ffffff",
                          }}
                          className="py-2.5 px-3 text-center"
                        >
                          Tipo Pago
                        </th>
                        <th
                          style={{
                            backgroundColor: "#2563eb",
                            color: "#ffffff",
                          }}
                          className="py-2.5 px-3 text-right"
                        >
                          Venta Neta
                        </th>
                        <th
                          style={{
                            backgroundColor: "#2563eb",
                            color: "#ffffff",
                          }}
                          className="py-2.5 px-3 text-right"
                        >
                          Capital
                        </th>
                        <th
                          style={{
                            backgroundColor: "#2563eb",
                            color: "#ffffff",
                          }}
                          className="py-2.5 px-3 text-right"
                        >
                          Ganancia
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-200">
                      {paginatedVentas.length === 0 ? (
                        <tr>
                          <td
                            colSpan={8}
                            className="py-6 text-center text-gray-400"
                          >
                            No se registraron ventas en el período seleccionado.
                          </td>
                        </tr>
                      ) : (
                        paginatedVentas.map((v) => (
                          <tr
                            key={v.ventaId}
                            className="hover:bg-gray-50 border-b"
                          >
                            <td className="py-2 px-3 font-semibold text-blue-700">
                              #{v.ventaId}
                            </td>
                            <td className="py-2 px-3 text-gray-600 text-xs">
                              {v.fecha
                                ? v.fecha.replace("T", " ").substring(0, 16)
                                : "S/F"}
                            </td>
                            <td className="py-2 px-3 font-medium text-gray-800">
                              {v.cliente}
                            </td>
                            <td className="py-2 px-3">
                              {v.seguro && v.seguro !== "Particular" ? (
                                <span className="inline-block bg-purple-100 text-purple-800 text-xs px-2 py-0.5 rounded-full font-semibold border border-purple-200">
                                  {v.seguro}
                                </span>
                              ) : (
                                <span className="text-gray-400 text-xs italic">
                                  Particular
                                </span>
                              )}
                            </td>
                            <td className="py-2 px-3 text-center">
                              <span
                                className={`inline-block px-2 py-0.5 rounded text-xs font-semibold ${
                                  v.tipoPago === "EFECTIVO" ||
                                  v.tipoPago === "Efectivo"
                                    ? "bg-green-100 text-green-800"
                                    : "bg-blue-100 text-blue-800"
                                }`}
                              >
                                {v.tipoPago}
                              </span>
                            </td>
                            <td className="py-2 px-3 text-right font-bold text-gray-900">
                              Bs{" "}
                              {Number(
                                v.totalNeto ?? v.totalVenta ?? 0
                              ).toFixed(2)}
                            </td>
                            <td className="py-2 px-3 text-right font-medium text-slate-700">
                              Bs {Number(v.capital ?? 0).toFixed(2)}
                            </td>
                            <td className="py-2 px-3 text-right font-bold text-emerald-600">
                              Bs {Number(v.ganancia ?? 0).toFixed(2)}
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>

                {/* Paginación */}
                <Pagination
                  currentPage={currentPage}
                  totalPages={totalPages}
                  onPageChange={(page) => setCurrentPage(page)}
                  totalItems={data.ventas?.length || 0}
                  itemsPerPage={itemsPerPage}
                  itemName="ventas"
                />
              </div>
            );
          })()}
        </>
      )}
    </div>
  );
};

export default CierreCaja;
