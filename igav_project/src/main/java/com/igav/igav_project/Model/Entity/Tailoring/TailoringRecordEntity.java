package com.igav.igav_project.Model.Entity.Tailoring;

import jakarta.persistence.*;
import lombok.*;

/**
 * Entidad JPA que persiste las fichas de sastrería y ajustes a medida asociadas a pedidos/prendas.
 */
@Entity
@Table(name = "tailoring_records")
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class TailoringRecordEntity {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "order_codigo", nullable = false, length = 80)
    private String orderCodigo;

    @Column(name = "cliente_nombre", nullable = false, length = 160)
    private String clienteNombre;

    @Column(name = "prenda_nombre", nullable = false, length = 160)
    private String prendaNombre;

    @Column(name = "prenda_sku", nullable = false, length = 80)
    private String prendaSku;

    @Column(name = "sastre_asignado", nullable = false, length = 120)
    private String sastreAsignado;

    @Column(name = "basta_pantalon_cm")
    private double bastaPantalonCm;

    @Column(name = "cintura_cm")
    private double cinturaCm;

    @Column(name = "talle_saco_cm")
    private double talleSacoCm;

    @Column(name = "largo_manga_cm")
    private double largoMangaCm;

    @Column(name = "hombro_cm")
    private double hombroCm;

    @Column(name = "instrucciones_sastre", length = 500)
    private String instruccionesSastre;

    @Column(name = "fecha_prueba", length = 60)
    private String fechaPrueba;

    @Column(name = "estado", nullable = false, length = 60)
    @Builder.Default
    private String estado = "PENDIENTE_MEDICION";
}
