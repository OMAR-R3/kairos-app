import {
    ErrorConexion,
    SesionExpiradaError,
    VisitaNoEncontradaError,
    VisitasService,
} from "@/services/VisitasService";

jest.mock("expo-secure-store", () => ({
    getItemAsync: jest.fn().mockResolvedValue("token-prueba"),
    setItemAsync: jest.fn(),
    deleteItemAsync: jest.fn(),
}));

const mockFetch = jest.fn();
global.fetch = mockFetch as any;

const respuesta = (status: number, body: unknown) => ({
    status,
    ok: status >= 200 && status < 300,
    json: async () => body,
});

describe("VisitasService.cancelarVisita", () => {
    beforeEach(() => mockFetch.mockReset());

    it("cancela con PATCH, Bearer y la ruta de la visita", async () => {
        mockFetch.mockResolvedValueOnce(
            respuesta(200, { success: true, data: { id: 85, estado: "cancelada" } }),
        );

        const r = await VisitasService.cancelarVisita("85");

        expect(r).toEqual({ id: 85, estado: "cancelada" });
        expect(mockFetch.mock.calls[0][0]).toContain("/api/visits/me/85/cancel");
        expect(mockFetch.mock.calls[0][1].method).toBe("PATCH");
        expect(mockFetch.mock.calls[0][1].headers.Authorization).toBe("Bearer token-prueba");
    });

    it.each(["abc", "0", "-1", "1.5", "", "12abc"])(
        "rechaza el id invalido (%s) sin llamar al servidor",
        async (id) => {
            await expect(VisitasService.cancelarVisita(id)).rejects.toThrow(
                "El identificador de la visita no es válido.",
            );
            expect(mockFetch).not.toHaveBeenCalled();
        },
    );

    it("404 lanza VisitaNoEncontradaError", async () => {
        mockFetch.mockResolvedValueOnce(respuesta(404, { success: false, error: "Visita no encontrada" }));
        await expect(VisitasService.cancelarVisita("85")).rejects.toBeInstanceOf(VisitaNoEncontradaError);
    });

    it("409 muestra el mensaje que manda el servidor", async () => {
        mockFetch.mockResolvedValueOnce(
            respuesta(409, { success: false, error: "Solo se puede cancelar una visita pendiente" }),
        );
        await expect(VisitasService.cancelarVisita("84")).rejects.toThrow(
            "Solo se puede cancelar una visita pendiente",
        );
    });

    it("429 avisa que son demasiados intentos", async () => {
        mockFetch.mockResolvedValueOnce(respuesta(429, { success: false }));
        await expect(VisitasService.cancelarVisita("85")).rejects.toThrow(
            "Demasiados intentos. Inténtalo más tarde.",
        );
    });

    it("un error sin mensaje usa el texto por defecto", async () => {
        mockFetch.mockResolvedValueOnce(respuesta(500, {}));
        await expect(VisitasService.cancelarVisita("85")).rejects.toThrow(
            "No se pudo cancelar la visita. Inténtalo de nuevo.",
        );
    });

    it.each([
        ["estado distinto", { success: true, data: { id: 85, estado: "pendiente" } }],
        ["id distinto", { success: true, data: { id: 99, estado: "cancelada" } }],
        ["sin data", { success: true }],
        ["success falso", { success: false, data: { id: 85, estado: "cancelada" } }],
    ])("no da por buena una respuesta 200 inconsistente (%s)", async (_nombre, body) => {
        mockFetch.mockResolvedValueOnce(respuesta(200, body));
        await expect(VisitasService.cancelarVisita("85")).rejects.toThrow(
            "No se pudo confirmar la cancelación. Revisa Mis visitas.",
        );
    });

    it("sin conexion lanza ErrorConexion", async () => {
        mockFetch.mockRejectedValueOnce(new TypeError("Network request failed"));
        await expect(VisitasService.cancelarVisita("85")).rejects.toBeInstanceOf(ErrorConexion);
    });

    // Va al final: un 401 cierra la sesion local y cambia el estado interno del modulo.
    it("401 lanza SesionExpiradaError", async () => {
        mockFetch.mockResolvedValueOnce(respuesta(401, { success: false, error: "No autenticado" }));
        await expect(VisitasService.cancelarVisita("85")).rejects.toBeInstanceOf(SesionExpiradaError);
    });
});