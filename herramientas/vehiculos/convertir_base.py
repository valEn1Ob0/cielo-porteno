"""Funciones que ya usa la conversion de aviones"""
import ctypes, importlib.util, os, sys
import numpy as np

_d = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'aviones')
sys.path.insert(0, _d)
_s = importlib.util.spec_from_file_location('convertir_aviones', os.path.join(_d, 'convertir.py'))
_m = importlib.util.module_from_spec(_s)
_s.loader.exec_module(_m)
objeto, empacar = _m.objeto, _m.empacar


def reducir(idx, vp, at, tri, error):
    """simplifica fuerte: junta costuras, tira piezas chicas y, si no alcanza, aproxima la forma"""
    from meshoptimizer._loader import lib
    z, f, u = ctypes.c_size_t, ctypes.POINTER(ctypes.c_float), ctypes.POINTER(ctypes.c_uint)
    q = lib.meshopt_simplifyWithAttributes
    q.restype = z
    q.argtypes = [u, u, z, f, z, z, f, z, f, z, ctypes.c_void_p, z, ctypes.c_float, ctypes.c_uint, ctypes.c_void_p]
    pe = np.ones(at.shape[1], np.float32)
    vp, at, idx = np.ascontiguousarray(vp), np.ascontiguousarray(at), np.ascontiguousarray(idx)
    des = np.zeros(len(idx), np.uint32)
    p = lambda a, t: a.ctypes.data_as(t)
    n = q(p(des, u), p(idx, u), len(idx), p(vp, f), len(vp), 12, p(at, f), 4 * at.shape[1], p(pe, f), at.shape[1], None, tri * 3, error, 8 | 32, None)
    return des[:n].copy()
