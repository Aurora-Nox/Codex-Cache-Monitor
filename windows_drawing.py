"""Shared drawing primitives for the Windows desktop controls."""
from System.Drawing.Drawing2D import GraphicsPath


def rounded(x, y, width, height, radius):
    path = GraphicsPath()
    d = radius * 2
    for left, top, angle in ((x, y, 180), (x + width - d, y, 270),
                             (x + width - d, y + height - d, 0), (x, y + height - d, 90)):
        path.AddArc(left, top, d, d, angle, 90)
    path.CloseFigure()
    return path
