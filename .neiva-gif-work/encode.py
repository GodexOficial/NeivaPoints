from pathlib import Path
import struct
folder = Path("C:/Users/Mathe/Downloads/Projeto Maria Dolores Neiva/NeivaPoints/.neiva-gif-work")
frames = sorted((folder / "neiva-frames").glob("*.gif"))
assert len(frames) == 100, len(frames)
extension = b"\x21\xff\x0bNETSCAPE2.0\x03\x01\x00\x00\x00"
with (folder / "Mascote_Atencao.gif").open("wb") as output:
    for number, frame in enumerate(frames):
        data = frame.read_bytes()
        packed = data[10]
        assert packed & 128
        index = 13 + 3 * (2 ** ((packed & 7) + 1))
        table = data[13:index]
        if not number:
            output.write(b"GIF89a" + data[6:13] + table + extension)
        transparency = None
        while data[index] == 0x21:
            if data[index+1] == 0xf9 and data[index+3] & 1:
                transparency = data[index+6]
            index += 2
            while data[index]:
                index += data[index] + 1
            index += 1
        assert data[index] == 0x2c
        assert not data[index+9] & 128
        flag = 9 if transparency is not None else 8
        output.write(b"\x21\xf9\x04" + bytes([flag, 5, 0, transparency or 0, 0]))
        output.write(data[index:index+9] + bytes([data[index+9] | 128 | (packed & 7)]) + table)
        output.write(data[index+10:-1])
    output.write(b"\x3b")
print("100 frames, 5000 ms, infinite loop,", (folder / "Mascote_Atencao.gif").stat().st_size, "bytes")
