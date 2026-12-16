import { Injectable } from '@angular/core';

import { DATOS_NEGOCIO } from '../../ventas/config/datos-negocio';

import {
  ReporteDiario,
  ReporteSemanal,
  ReporteMensual,
  ProductoRankingReporte
} from './reporte.service';

export type ReporteExportable =
  ReporteDiario
  | ReporteSemanal
  | ReporteMensual;

@Injectable({
  providedIn: 'root'
})
export class ReporteExportacionService {

  obtenerPeriodo(reporte: ReporteExportable): {
    titulo: string;
    descripcion: string;
    archivo: string;
    meta: number;
  } {

    if ('inicio_mes' in reporte) {

      return {
        titulo: 'REPORTE MENSUAL',

        descripcion:
          `${this.fecha(reporte.inicio_mes)} al ` +
          `${this.fecha(reporte.fin_mes)}`,

        archivo:
          `Reporte_Mensual_${reporte.inicio_mes.slice(0, 7)}`,

        meta: reporte.meta_mensual
      };
    }

    if ('inicio_semana' in reporte) {

      return {
        titulo: 'REPORTE SEMANAL',

        descripcion:
          `${this.fecha(reporte.inicio_semana)} al ` +
          `${this.fecha(reporte.fin_semana)}`,

        archivo:
          `Reporte_Semanal_${reporte.inicio_semana}` +
          `_al_${reporte.fin_semana}`,

        meta: reporte.meta_semanal
      };
    }

    return {
      titulo: 'REPORTE DIARIO',

      descripcion: this.fecha(reporte.fecha),

      archivo: `Reporte_Diario_${reporte.fecha}`,

      meta: reporte.meta_diaria
    };
  }

  async exportarPdf(
    reporte: ReporteExportable
  ): Promise<void> {

    const { jsPDF } = await import('jspdf');

    const { autoTable } = await import('jspdf-autotable');

    const documento = new jsPDF({
      orientation: 'portrait',
      unit: 'mm',
      format: 'a4'
    });

    const periodo = this.obtenerPeriodo(reporte);

    const ancho = documento.internal.pageSize.getWidth();

    const alto = documento.internal.pageSize.getHeight();

    const margen = 14;

    let y = 16;

    documento.setProperties({
      title: periodo.titulo,
      author: DATOS_NEGOCIO.nombreComercial,
      subject: periodo.descripcion
    });

    const logo = await this.cargarLogo();

    if (logo) {

      const proporcion =
        logo.naturalWidth / logo.naturalHeight;

      const anchoLogo = Math.min(35, 20 * proporcion);

      const altoLogo = anchoLogo / proporcion;

      documento.addImage(
        logo,
        'PNG',
        margen,
        y,
        anchoLogo,
        altoLogo
      );

      y += altoLogo + 5;
    }

    documento.setFont('helvetica', 'bold');

    documento.setFontSize(15);

    documento.setTextColor(33, 27, 74);

    documento.text(
      DATOS_NEGOCIO.nombreComercial,
      ancho / 2,
      y + 5,
      { align: 'center' }
    );

    y += 11;

    documento.setFontSize(9);

    documento.setFont('helvetica', 'normal');

    documento.setTextColor(100, 116, 139);

    documento.text(
      DATOS_NEGOCIO.ubicacion,
      ancho / 2,
      y,
      { align: 'center' }
    );

    y += 7;

    documento.setDrawColor(124, 58, 237);

    documento.setLineWidth(0.7);

    documento.line(
      margen,
      y,
      ancho - margen,
      y
    );

    y += 10;

    documento.setFont('helvetica', 'bold');

    documento.setFontSize(15);

    documento.setTextColor(33, 27, 74);

    documento.text(
      periodo.titulo,
      ancho / 2,
      y,
      { align: 'center' }
    );

    y += 7;

    documento.setFont('helvetica', 'normal');

    documento.setFontSize(11);

    documento.text(
      periodo.descripcion,
      ancho / 2,
      y,
      { align: 'center' }
    );

    y += 10;

    const tabla = (
      titulo: string,
      cabeceras: string[],
      filas: string[][]
    ): void => {

      if (y + 30 > alto - 18) {

        documento.addPage();

        y = margen;
      }

      documento.setFont('helvetica', 'bold');

      documento.setFontSize(11);

      documento.setTextColor(33, 27, 74);

      documento.text(
        titulo,
        margen,
        y
      );

      y += 4;

      const contenido = filas.length > 0
        ? filas
        : [[
            'Sin registros',
            ...cabeceras.slice(1).map(() => '')
          ]];

      autoTable(documento, {

        startY: y,

        head: [cabeceras],

        body: contenido,

        theme: 'striped',

        showHead: 'everyPage',

        rowPageBreak: 'avoid',

        margin: {
          top: 14,
          left: margen,
          right: margen,
          bottom: 18
        },

        styles: {
          font: 'helvetica',
          fontSize: 9,
          cellPadding: 3,
          overflow: 'linebreak',
          textColor: [51, 65, 85]
        },

        headStyles: {
          fillColor: [45, 32, 88],
          textColor: [255, 255, 255],
          fontStyle: 'bold'
        },

        alternateRowStyles: {
          fillColor: [247, 245, 252]
        }
      });

      const documentoTabla = documento as typeof documento & {
        lastAutoTable?: {
          finalY: number;
        };
      };

      y = (documentoTabla.lastAutoTable?.finalY ?? y) + 10;
    };

    tabla(
      'Resumen comercial',
      ['Indicador', 'Resultado'],
      this.obtenerResumen(reporte)
    );

    tabla(
      'Ranking de productos vendidos',
      ['Puesto', 'Producto', 'Unidades', 'Total vendido'],

      this.obtenerRanking(reporte).map(
        (producto, indice) => [
          String(indice + 1),
          producto.nombre_producto,
          String(producto.cantidad),
          this.moneda(producto.total_vendido)
        ]
      )
    );

    tabla(
      'Ventas por trabajador',
      ['Trabajador', 'Ventas', 'Total vendido'],

      reporte.ventas_por_usuario.map(
        trabajador => [
          trabajador.usuario,
          String(trabajador.cantidad_ventas),
          this.moneda(trabajador.total_vendido)
        ]
      )
    );

    if ('ventas_por_dia' in reporte) {

      tabla(
        'Resumen de ventas por dia',
        ['Fecha', 'Ventas', 'Unidades', 'Total vendido'],

        reporte.ventas_por_dia.map(
          dia => [
            this.fecha(dia.fecha),
            String(dia.numero_ventas),
            String(dia.productos_vendidos),
            this.moneda(dia.total_vendido)
          ]
        )
      );

    }

    if (y + 20 > alto - 18) {

      documento.addPage();

      y = margen;
    }

    documento.setFontSize(8);

    documento.setFont('helvetica', 'normal');

    documento.setTextColor(100, 116, 139);

    const aclaracion = documento.splitTextToSize(

      'Los indicadores comerciales y el ranking excluyen las ventas ' +
      'anuladas. La ganancia bruta es aproximada y no incluye los ' +
      'demas gastos del negocio.',

      ancho - margen * 2
    );

    documento.text(aclaracion, margen, y);

    const paginas = documento.getNumberOfPages();

    for (let pagina = 1; pagina <= paginas; pagina++) {

      documento.setPage(pagina);

      documento.setDrawColor(226, 232, 240);

      documento.setLineWidth(0.3);

      documento.line(
        margen,
        alto - 13,
        ancho - margen,
        alto - 13
      );

      documento.setFontSize(8);

      documento.setTextColor(100, 116, 139);

      documento.text(
        'Pequelandia - Documento de control interno',
        margen,
        alto - 8
      );

      documento.text(
        `${pagina} / ${paginas}`,
        ancho - margen,
        alto - 8,
        { align: 'right' }
      );
    }

    documento.save(`${periodo.archivo}.pdf`);
  }

  async crearReporteTermico(
    reporte: ReporteExportable
  ): Promise<HTMLCanvasElement> {

    const ancho = 384;

    const margen = 12;

    const anchoUtil = ancho - margen * 2;

    const canvas = document.createElement('canvas');

    canvas.width = ancho;

    canvas.height = 1;

    const contexto = canvas.getContext('2d');

    if (!contexto) {

      throw new Error(
        'No se pudo generar el reporte termico.'
      );
    }

    const lineas: {
      texto: string;
      x: number;
      y: number;
      fuente: string;
      alineacion: CanvasTextAlign;
    }[] = [];

    const cabecera = await this.crearCabeceraTermica(
      this.obtenerPeriodo(reporte).titulo
    );

    let y = cabecera.height + 23;

    const dividirTexto = (
      texto: string,
      fuente: string,
      limite: number
    ): string[] => {

      contexto.font = fuente;

      let restante = texto.trim();

      const resultado: string[] = [];

      if (!restante) {
        return [''];
      }

      while (restante.length > 0) {

        let cantidad = restante.length;

        while (
          cantidad > 1
          && contexto.measureText(
            restante.slice(0, cantidad)
          ).width > limite
        ) {

          cantidad--;
        }

        if (cantidad < restante.length) {

          const ultimoEspacio =
            restante.lastIndexOf(' ', cantidad);

          if (ultimoEspacio > 0) {

            cantidad = ultimoEspacio;
          }
        }

        resultado.push(
          restante.slice(0, cantidad).trim()
        );

        restante =
          restante.slice(cantidad).trim();
      }

      return resultado;
    };

    const escribir = (
      texto: string,
      tamano = 17,
      negrita = false,
      alineacion: CanvasTextAlign = 'left'
    ): void => {

      const fuente =
        `${negrita ? 'bold' : 'normal'} ${tamano}px Arial`;

      const partes = dividirTexto(
        texto,
        fuente,
        anchoUtil
      );

      const x = alineacion === 'center'
        ? ancho / 2
        : alineacion === 'right'
          ? ancho - margen
          : margen;

      for (const parte of partes) {

        lineas.push({
          texto: parte,
          x,
          y,
          fuente,
          alineacion
        });

        y += tamano + 8;
      }
    };

    const separador = (): void => {

      escribir(
        '------------------------------------------',
        16,
        false,
        'center'
      );
    };

    const par = (
      etiqueta: string,
      valor: string,
      negrita = false
    ): void => {

      const fuente =
        `${negrita ? 'bold' : 'normal'} 17px Arial`;

      contexto.font = fuente;

      const anchoValor =
        contexto.measureText(valor).width;

      const limiteEtiqueta =
        anchoUtil - anchoValor - 14;

      if (limiteEtiqueta < 100) {

        escribir(etiqueta, 17, negrita);

        escribir(valor, 17, negrita, 'right');

        return;
      }

      const partes = dividirTexto(
        etiqueta,
        fuente,
        limiteEtiqueta
      );

      lineas.push({
        texto: valor,
        x: ancho - margen,
        y,
        fuente,
        alineacion: 'right'
      });

      for (const parte of partes) {

        lineas.push({
          texto: parte,
          x: margen,
          y,
          fuente,
          alineacion: 'left'
        });

        y += 25;
      }
    };

    const periodo = this.obtenerPeriodo(reporte);



    escribir(
      periodo.descripcion,
      17,
      false,
      'center'
    );

    separador();

    par(
      'Total vendido',
      this.moneda(reporte.total_vendido),
      true
    );

    par(
      'Costo de mercaderia',
      this.moneda(reporte.costo_estimado)
    );

    par(
      'Ganancia bruta',
      this.moneda(reporte.ganancia_estimada),
      true
    );

    par(
      'Ventas realizadas',
      String(reporte.numero_ventas)
    );

    par(
      'Unidades vendidas',
      String(reporte.productos_vendidos)
    );

    par(
      'Meta del periodo',
      this.moneda(periodo.meta)
    );

    par(
      'Meta alcanzada',
      `${Number(reporte.porcentaje_meta).toFixed(1)}%`
    );

    separador();

    escribir(
      'PRODUCTOS MAS VENDIDOS',
      18,
      true,
      'center'
    );

    const ranking = this.obtenerRanking(reporte);

    const productos = ranking.slice(0, 5);

    if (productos.length === 0) {

      escribir(
        'Sin productos vendidos',
        16,
        false,
        'center'
      );

    } else {

      productos.forEach(
        (producto, indice) => {

          par(
            `${indice + 1}. ${producto.nombre_producto}`,
            `${producto.cantidad} und.`
          );

          escribir(
            `Total: ${this.moneda(producto.total_vendido)}`,
            15,
            false,
            'right'
          );

          y += 4;
        }
      );
    }

    if (ranking.length > 5) {

      escribir(
        `Se muestran 5 de ${ranking.length} productos.`,
        14,
        false,
        'center'
      );

      escribir(
        'Consulta el PDF para ver el ranking completo.',
        14,
        false,
        'center'
      );
    }

    separador();

    escribir(
      'VENTAS POR TRABAJADOR',
      18,
      true,
      'center'
    );

    if (reporte.ventas_por_usuario.length === 0) {

      escribir(
        'Sin ventas registradas',
        16,
        false,
        'center'
      );

    } else {

      for (const trabajador of reporte.ventas_por_usuario) {

        par(
          trabajador.usuario,
          this.moneda(trabajador.total_vendido)
        );

        escribir(
          `${trabajador.cantidad_ventas} ventas`,
          15
        );
      }
    }

    separador();

    escribir(
      'No incluye ventas anuladas.',
      14,
      false,
      'center'
    );

    escribir(
      'Ganancia bruta aproximada.',
      14,
      false,
      'center'
    );

    escribir(
      'Documento de control interno',
      14,
      true,
      'center'
    );

    canvas.height = Math.ceil(y + 15);

    contexto.fillStyle = '#ffffff';

    contexto.fillRect(
      0,
      0,
      canvas.width,
      canvas.height
    );

    contexto.drawImage(
      cabecera,
      0,
      0
    );

    contexto.fillStyle = '#000000';

    contexto.textBaseline = 'alphabetic';

    for (const linea of lineas) {

      contexto.font = linea.fuente;

      contexto.textAlign = linea.alineacion;

      contexto.fillText(
        linea.texto,
        linea.x,
        linea.y
      );
    }

    return canvas;
  }

  private obtenerResumen(
    reporte: ReporteExportable
  ): string[][] {

    const periodo = this.obtenerPeriodo(reporte);

    return [
      [
        'Total vendido',
        this.moneda(reporte.total_vendido)
      ],
      [
        'Costo de productos vendidos',
        this.moneda(reporte.costo_estimado)
      ],
      [
        'Ganancia bruta',
        this.moneda(reporte.ganancia_estimada)
      ],
      [
        'Ventas realizadas',
        String(reporte.numero_ventas)
      ],
      [
        'Unidades vendidas',
        String(reporte.productos_vendidos)
      ],
      [
        'Meta del periodo',
        this.moneda(periodo.meta)
      ],
      [
        'Cumplimiento de meta',
        `${Number(reporte.porcentaje_meta).toFixed(2)}%`
      ]
    ];
  }

  private obtenerRanking(
    reporte: ReporteExportable
  ): ProductoRankingReporte[] {

    return [...(reporte.ranking_productos ?? [])]
      .sort(
        (a, b) =>
          Number(b.cantidad) - Number(a.cantidad)
          || a.id_producto - b.id_producto
      );
  }

  private moneda(valor: number | string): string {

    return `S/ ${Number(valor).toFixed(2)}`;
  }

  private fecha(valor: string): string {

    const partes =
      valor.slice(0, 10).split('-');

    if (partes.length !== 3) {

      return valor;
    }

    return `${partes[2]}/${partes[1]}/${partes[0]}`;
  }

  private obtenerAreaVisibleLogo(
    logo: HTMLImageElement
  ): {
    x: number;
    y: number;
    ancho: number;
    alto: number;
  } {
    const anchoOriginal =
      logo.naturalWidth
      || logo.width;

    const altoOriginal =
      logo.naturalHeight
      || logo.height;

    const canvas =
      document.createElement(
        'canvas'
      );

    canvas.width =
      anchoOriginal;

    canvas.height =
      altoOriginal;

    const contexto =
      canvas.getContext(
        '2d',
        {
          willReadFrequently: true
        }
      );

    if (!contexto) {
      return {
        x: 0,
        y: 0,
        ancho: anchoOriginal,
        alto: altoOriginal
      };
    }

    contexto.clearRect(
      0,
      0,
      anchoOriginal,
      altoOriginal
    );

    contexto.drawImage(
      logo,
      0,
      0
    );

    const imagen =
      contexto.getImageData(
        0,
        0,
        anchoOriginal,
        altoOriginal
      );

    let minimoX =
      anchoOriginal;

    let minimoY =
      altoOriginal;

    let maximoX =
      -1;

    let maximoY =
      -1;

    for (
      let posicionY = 0;
      posicionY < altoOriginal;
      posicionY += 1
    ) {
      for (
        let posicionX = 0;
        posicionX < anchoOriginal;
        posicionX += 1
      ) {
        const indice =
          (
            posicionY
            * anchoOriginal
            + posicionX
          ) * 4;

        const rojo =
          imagen.data[indice];

        const verde =
          imagen.data[
            indice + 1
          ];

        const azul =
          imagen.data[
            indice + 2
          ];

        const alfa =
          imagen.data[
            indice + 3
          ];

        const pixelVisible =
          alfa > 20
          && (
            rojo < 248
            || verde < 248
            || azul < 248
          );

        if (!pixelVisible) {
          continue;
        }

        minimoX =
          Math.min(
            minimoX,
            posicionX
          );

        minimoY =
          Math.min(
            minimoY,
            posicionY
          );

        maximoX =
          Math.max(
            maximoX,
            posicionX
          );

        maximoY =
          Math.max(
            maximoY,
            posicionY
          );
      }
    }

    if (
      maximoX < minimoX
      || maximoY < minimoY
    ) {
      return {
        x: 0,
        y: 0,
        ancho: anchoOriginal,
        alto: altoOriginal
      };
    }

    const margen =
      2;

    const x =
      Math.max(
        0,
        minimoX - margen
      );

    const y =
      Math.max(
        0,
        minimoY - margen
      );

    const limiteX =
      Math.min(
        anchoOriginal - 1,
        maximoX + margen
      );

    const limiteY =
      Math.min(
        altoOriginal - 1,
        maximoY + margen
      );

    return {
      x,
      y,

      ancho:
        limiteX
        - x
        + 1,

      alto:
        limiteY
        - y
        + 1
    };
  }

  private readonly anchoPapel = 384;

  private async crearCabeceraTermica(
    titulo: string
  ): Promise<HTMLCanvasElement> {

    const canvas = document.createElement('canvas');

    canvas.width = this.anchoPapel;
    canvas.height = 600;

    const contexto = canvas.getContext('2d');

    if (!contexto) {
      throw new Error('No se pudo crear la cabecera.');
    }

    contexto.fillStyle = '#ffffff';
    contexto.fillRect(0, 0, canvas.width, canvas.height);

    contexto.fillStyle = '#000000';
    contexto.textBaseline = 'top';
    contexto.imageSmoothingEnabled = true;

    let y = 0;

    const logo =
      await this.cargarLogo();

    if (logo) {
      const areaLogo =
        this.obtenerAreaVisibleLogo(
          logo
        );

      const anchoMaximo =
        300;

      const altoMaximo =
        125;

      const escala =
        Math.min(
          anchoMaximo
            / areaLogo.ancho,

          altoMaximo
            / areaLogo.alto
        );

      const anchoLogo =
        areaLogo.ancho
        * escala;

      const altoLogo =
        areaLogo.alto
        * escala;

      contexto.drawImage(
        logo,
        areaLogo.x,
        areaLogo.y,
        areaLogo.ancho,
        areaLogo.alto,
        (
          this.anchoPapel
          - anchoLogo
        ) / 2,
        y,
        anchoLogo,
        altoLogo
      );

      y +=
        altoLogo
        + 3;
    }

    const nombreComercial =
      String(
        DATOS_NEGOCIO
          .nombreComercial
        ?? ''
      )
        .trim()
        .toUpperCase();

    const nombrePrincipal =
      nombreComercial
        .replace(
          /\s+A\s*&\s*A\s*$/i,
          ''
        )
        .trim()
      || nombreComercial;

    const nombreComplementario =
      /A\s*&\s*A\s*$/i
        .test(
          nombreComercial
        )
        ? 'A & A'
        : '';

    y = this.dibujarTextoCentrado(
      contexto,
      nombrePrincipal,
      y,
      18,
      900
    );

    if (nombreComplementario) {
      y = this.dibujarTextoCentrado(
        contexto,
        nombreComplementario,
        y,
        17,
        900
      );
    }

    y += 4;

    y = this.dibujarLinea(
      contexto,
      y
    );

    y = this.dibujarTextoCentrado(
      contexto,
      titulo,
      y + 5,
      19,
      900
    );


    y += 4;

    y = this.dibujarLinea(contexto, y);

    const resultado = document.createElement('canvas');

    resultado.width = this.anchoPapel;
    resultado.height = Math.ceil(y);

    const contextoFinal = resultado.getContext('2d');

    if (!contextoFinal) {
      throw new Error('No se pudo finalizar la cabecera.');
    }

    contextoFinal.drawImage(canvas, 0, 0);

    return resultado;
  }

  private dibujarTextoCentrado(
    contexto:
      CanvasRenderingContext2D,

    texto: string,

    y: number,

    tamano: number,

    peso: number
  ): number {
    contexto.font =
      `${peso} ${tamano}px Arial`;

    contexto.textAlign =
      'center';

    const lineas =
      this.dividirTextoPorAncho(
        contexto,
        texto,
        360
      );

    for (
      let indice = 0;
      indice < lineas.length;
      indice += 1
    ) {
      contexto.fillText(
        lineas[indice],
        this.anchoPapel / 2,
        y
        + indice
        * (
          tamano + 3
        )
      );
    }

    return y
      + lineas.length
      * (
        tamano + 3
      );
  }


  private dibujarLinea(
    contexto:
      CanvasRenderingContext2D,

    y: number
  ): number {
    contexto.fillStyle =
      '#000000';

    contexto.fillRect(
      8,
      y,
      368,
      2
    );

    return y + 4;
  }


  private dividirTextoPorAncho(
    contexto:
      CanvasRenderingContext2D,

    texto: string,

    anchoMaximo: number
  ): string[] {
    const palabras =
      String(texto ?? '')
        .trim()
        .split(/\s+/)
        .filter(Boolean);

    if (
      palabras.length === 0
    ) {
      return ['-'];
    }

    const lineas:
      string[] = [];

    let lineaActual = '';

    for (
      const palabra
      of palabras
    ) {
      const propuesta =
        lineaActual
          ? `${lineaActual} ${palabra}`
          : palabra;

      if (
        contexto
          .measureText(
            propuesta
          )
          .width
        <= anchoMaximo
      ) {
        lineaActual =
          propuesta;
      } else {
        if (lineaActual) {
          lineas.push(
            lineaActual
          );
        }

        lineaActual =
          palabra;
      }
    }

    if (lineaActual) {
      lineas.push(
        lineaActual
      );
    }

    return lineas;
  }



  private cargarLogo(): Promise<HTMLImageElement | null> {

    return new Promise(resolve => {

      const imagen = new Image();

      imagen.onload = () => resolve(imagen);

      imagen.onerror = () => resolve(null);

      imagen.src = DATOS_NEGOCIO.rutaLogo;
    });
  }
}