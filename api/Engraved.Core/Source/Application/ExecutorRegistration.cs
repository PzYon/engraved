using Engraved.Core.Application.Commands;
using Engraved.Core.Application.Commands.Entries.AddSchedule;
using Engraved.Core.Application.Commands.Entries.Delete;
using Engraved.Core.Application.Commands.Entries.Move;
using Engraved.Core.Application.Commands.Entries.Upsert.Counter;
using Engraved.Core.Application.Commands.Entries.Upsert.Gauge;
using Engraved.Core.Application.Commands.Entries.Upsert.LogBook;
using Engraved.Core.Application.Commands.Entries.Upsert.Scraps;
using Engraved.Core.Application.Commands.Entries.Upsert.Timer;
using Engraved.Core.Application.Commands.Journals.Add;
using Engraved.Core.Application.Commands.Journals.AddSchedule;
using Engraved.Core.Application.Commands.Journals.Delete;
using Engraved.Core.Application.Commands.Journals.Edit;
using Engraved.Core.Application.Commands.Journals.EditPermissions;
using Engraved.Core.Application.Commands.Journals.UpdateTags;
using Engraved.Core.Application.Commands.Users.AddJournalToFavorites;
using Engraved.Core.Application.Commands.Users.CleanupTags;
using Engraved.Core.Application.Commands.Users.ClearDeletedEntries;
using Engraved.Core.Application.Commands.Users.Delete;
using Engraved.Core.Application.Commands.Users.RemoveDeletedEntry;
using Engraved.Core.Application.Commands.Users.RemoveJournalFromFavorites;
using Engraved.Core.Application.Commands.Users.SaveScratchpad;
using Engraved.Core.Application.Commands.Users.UpdateTags;
using Engraved.Core.Application.Queries;
using Engraved.Core.Application.Queries.Entries.Get;
using Engraved.Core.Application.Queries.Entries.GetActive;
using Engraved.Core.Application.Queries.Entries.GetAllJournal;
using Engraved.Core.Application.Queries.Entries.Search;
using Engraved.Core.Application.Queries.Export;
using Engraved.Core.Application.Queries.Files.CreateUpload;
using Engraved.Core.Application.Queries.Files.GetUrl;
using Engraved.Core.Application.Queries.Journals.Get;
using Engraved.Core.Application.Queries.Journals.GetAll;
using Engraved.Core.Application.Queries.Search.Entities;
using Engraved.Core.Application.Queries.Search.Related;
using Engraved.Core.Application.Queries.SystemInfo.Get;
using Engraved.Core.Application.Queries.Users.GetAdminOverview;
using Engraved.Core.Application.Queries.Users.GetDeletedEntries;
using Engraved.Core.Application.Queries.Users.GetScratchpad;
using Engraved.Core.Domain.Entries;
using Engraved.Core.Domain.Journals;
using Engraved.Core.Domain.Users;
using Microsoft.Extensions.DependencyInjection;

namespace Engraved.Core.Application;

public static class ExecutorRegistration
{
  public static void RegisterCommands(IServiceCollection services)
  {
    services.AddTransient<DeletedEntriesRecorder>();

    RegisterCommand<AddJournalCommand, AddJournalCommandExecutor>(services);
    RegisterCommand<
      AddJournalToFavoritesCommand,
      AddJournalToFavoritesCommandExecutor
    >(services);
    RegisterCommand<
      UpdateJournalUserTagsCommand,
      UpdateJournalUserTagsCommandExecutor
    >(services);
    RegisterCommand<UpdateUserTagsCommand, UpdateUserTagsCommandExecutor>(
      services
    );
    RegisterCommand<
      UpsertCounterEntryCommand,
      UpsertCounterEntryCommandExecutor
    >(services);
    RegisterCommand<UpsertGaugeEntryCommand, UpsertGaugeEntryCommandExecutor>(
      services
    );
    RegisterCommand<UpsertScrapsEntryCommand, UpsertScrapsEntryCommandExecutor>(
      services
    );
    RegisterCommand<
      UpsertLogBookEntryCommand,
      UpsertLogBookEntryCommandExecutor
    >(services);
    RegisterCommand<UpsertTimerEntryCommand, UpsertTimerEntryCommandExecutor>(
      services
    );
    RegisterCommand<DeleteEntryCommand, DeleteEntryCommandExecutor>(services);
    RegisterCommand<DeleteJournalCommand, DeleteJournalCommandExecutor>(
      services
    );
    RegisterCommand<EditJournalCommand, EditJournalCommandExecutor>(services);
    RegisterCommand<
      EditJournalPermissionsCommand,
      EditJournalPermissionsCommandExecutor
    >(services);
    RegisterCommand<MoveEntryCommand, MoveEntryCommandExecutor>(services);
    RegisterCommand<
      RemoveJournalFromFavoritesCommand,
      RemoveJournalFromFavoritesCommandExecutor
    >(services);
    RegisterCommand<CleanupTagsCommand, CleanupTagsCommandExecutor>(services);
    RegisterCommand<
      AddScheduleToJournalCommand,
      AddScheduleToJournalCommandExecutor
    >(services);
    RegisterCommand<
      AddScheduleToEntryCommand,
      AddScheduleToEntryCommandExecutor
    >(services);
    RegisterCommand<DeleteUserCommand, DeleteUserCommandExecutor>(services);
    RegisterCommand<SaveScratchpadCommand, SaveScratchpadCommandExecutor>(
      services
    );
    RegisterCommand<
      RemoveDeletedEntryCommand,
      RemoveDeletedEntryCommandExecutor
    >(services);
    RegisterCommand<
      ClearDeletedEntriesCommand,
      ClearDeletedEntriesCommandExecutor
    >(services);
  }

  private static void RegisterCommand<TCommand, TCommandExecutor>(
    IServiceCollection services
  )
    where TCommand : ICommand
    where TCommandExecutor : class, ICommandExecutor<TCommand>
  {
    services.AddTransient<ICommandExecutor<TCommand>, TCommandExecutor>();
  }

  public static void RegisterQueries(IServiceCollection services)
  {
    RegisterQuery<IEntry?, GetActiveEntryQuery, GetActiveEntryQueryExecutor>(
      services
    );
    RegisterQuery<IEntry?, GetEntryQuery, GetEntryQueryExecutor>(services);
    RegisterQuery<
      SearchEntriesQueryResult,
      SearchEntriesQuery,
      SearchEntriesQueryExecutor
    >(services);
    RegisterQuery<
      IEntry[],
      GetAllJournalEntriesQuery,
      GetAllJournalEntriesQueryExecutor
    >(services);
    RegisterQuery<IJournal[], GetAllJournalsQuery, GetAllJournalsQueryExecutor>(
      services
    );
    RegisterQuery<IJournal?, GetJournalQuery, GetJournalQueryExecutor>(
      services
    );
    RegisterQuery<
      SearchEntitiesResult,
      SearchEntitiesQuery,
      SearchEntitiesQueryExecutor
    >(services);
    RegisterQuery<
      SearchEntitiesResult,
      GetRelatedEntitiesQuery,
      GetRelatedEntitiesQueryExecutor
    >(services);
    RegisterQuery<SystemInfo, GetSystemInfoQuery, GetSystemInfoQueryExecutor>(
      services
    );
    RegisterQuery<ExportedDataResult, ExportDataQuery, ExportDataQueryExecutor>(
      services
    );
    RegisterQuery<
      AdminUserItem[],
      GetAdminUsersOverviewQuery,
      GetAdminUsersOverviewQueryExecutor
    >(services);
    RegisterQuery<
      CreateFileUploadResult,
      CreateFileUploadQuery,
      CreateFileUploadQueryExecutor
    >(services);
    RegisterQuery<GetFileUrlResult?, GetFileUrlQuery, GetFileUrlQueryExecutor>(
      services
    );
    RegisterQuery<
      UserScratchpad?,
      GetScratchpadQuery,
      GetScratchpadQueryExecutor
    >(services);
    RegisterQuery<
      DeletedEntry[],
      GetDeletedEntriesQuery,
      GetDeletedEntriesQueryExecutor
    >(services);
  }

  private static void RegisterQuery<TResult, TQuery, TQueryExecutor>(
    IServiceCollection services
  )
    where TQuery : IQuery
    where TQueryExecutor : class, IQueryExecutor<TResult, TQuery>
  {
    services.AddTransient<IQueryExecutor<TResult, TQuery>, TQueryExecutor>();
  }
}
