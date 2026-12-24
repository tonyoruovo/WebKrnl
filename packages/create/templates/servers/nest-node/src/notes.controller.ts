/**
 * The API of the app: GET /health, and the notes of Sync (GET /api/notes,
 * PUT and DELETE /api/notes/<id>). It keeps the notes in memory: replace the
 * map with your database.
 */
import { Body, Controller, Delete, Get, HttpCode, Param, Put } from '@nestjs/common';

@Controller()
export class NotesController {
  private readonly notes = new Map<string, unknown>();

  @Get('health')
  @HttpCode(204)
  health(): void {}

  @Get('api/notes')
  list(): string[] {
    return [...this.notes.keys()];
  }

  @Put('api/notes/:id')
  save(@Param('id') id: string, @Body() body: unknown): { ok: true } {
    this.notes.set(id, body);
    return { ok: true };
  }

  @Delete('api/notes/:id')
  remove(@Param('id') id: string): { ok: true } {
    this.notes.delete(id);
    return { ok: true };
  }
}
