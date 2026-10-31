package com.igav.igav_project.DAO;

import com.igav.igav_project.Model.Entity.Commerce.Rental.Rental;
import com.igav.igav_project.Repository.RentalRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.mockito.Mockito;

import java.util.List;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

@DisplayName("Pruebas Unitarias - Patron DAO (Data Access Object)")
class RentalDAOTest {

    private RentalRepository rentalRepository;
    private RentalDAO rentalDAO;

    @BeforeEach
    void setUp() {
        rentalRepository = Mockito.mock(RentalRepository.class);
        rentalDAO = new RentalDAOImpl(rentalRepository);
    }

    @Test
    @DisplayName("Debe delegar findById correctamente al repositorio JPA")
    void testFindById() {
        Rental mockRental = Mockito.mock(Rental.class);
        when(rentalRepository.findById(1L)).thenReturn(Optional.of(mockRental));

        Optional<Rental> result = rentalDAO.findById(1L);

        assertTrue(result.isPresent());
        assertSame(mockRental, result.get());
        verify(rentalRepository, times(1)).findById(1L);
    }

    @Test
    @DisplayName("Debe listar alquileres por sucursal a traves del DAO")
    void testFindByBranchId() {
        Rental mockRental = Mockito.mock(Rental.class);
        when(rentalRepository.findByBranchId(5L)).thenReturn(List.of(mockRental));

        List<Rental> list = rentalDAO.findByBranchId(5L);

        assertEquals(1, list.size());
        verify(rentalRepository, times(1)).findByBranchId(5L);
    }
}